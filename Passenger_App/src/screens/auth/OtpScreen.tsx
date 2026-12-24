import { PageGradient } from '../../theme/AppBackground';
import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedTextInput as TextInput,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useCallback, useEffect, useMemo, useRef, useState, type ElementRef } from 'react';
import {
  AppState,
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
import { sendOtp, verifyOtp } from '../../services/auth';
import { getBackendUserId, getProfile, loginAs } from '../../services/userProfile';
import { clearLastAccount, saveLastAccount } from '../../services/authStorage';
import { colors } from '../../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'Otp'>;

export default function OtpScreen({ navigation, route }: Props) {
  const { activateUser } = useAppTheme();
  const { method, value, welcomeBack = false } = route.params;
  const inputRef = useRef<ElementRef<typeof TextInput>>(null);
  const verifying = useRef(false);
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

  const [noteHeight, setNoteHeight] = useState(0);
  const remaining = viewport - card.y - card.height;
  const noteGap = keyboardVisible && remaining > 16 && remaining < noteHeight + 16 ? remaining : 16;

  useEffect(() => {
    if (!viewport || !card.height) return;
    // Keep the form in view without hiding more of the header than necessary.
    const offset = Math.min(card.y, Math.max(0, card.y + card.height + 8 - viewport));
    scrollRef.current?.scrollTo({ y: keyboardVisible ? offset : 0, animated: true });
  }, [keyboardVisible, viewport, card.y, card.height]);

  const isEmail = method === 'email';
  const isComplete = code.length === 6;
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
    const timer = setTimeout(focusOtpInput, 100);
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
    const blink = Animated.loop(Animated.sequence([
      Animated.timing(cursorOpacity, { toValue: 0, duration: 500, useNativeDriver: true }),
      Animated.timing(cursorOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
    ]));
    blink.start();
    return () => blink.stop();
  }, [cursorOpacity]);

  useEffect(() => {
    if (seconds === 0) return;
    const timer = setTimeout(() => setSeconds((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(focusOtpInput, 75);
    return () => clearTimeout(timer);
  }, [error, focusOtpInput]);

  const onVerify = async () => {
    if (!isComplete || loading || verifying.current) return;
    verifying.current = true;
    setLoading(true);
    setError('');
    setCodeError(false);
    try {
      const result = await verifyOtp(value, code, method);
      if (!result.success) {
        setError('Wrong OTP. Please try again.');
        setCodeError(true);
        updateCode('');
        setSelection({ start: 0, end: 0 });
        return;
      }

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
        routes: [{ name: hasProfile ? 'Main' : 'ProfileSetup' }],
      });
    } catch {
      setError('Could not verify your number. Please check your connection and try again.');
      updateCode('');
      setSelection({ start: 0, end: 0 });
    } finally {
      setLoading(false);
      verifying.current = false;
    }
  };

  const onResend = async () => {
    if (seconds > 0 || loading || resending) return;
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
      setResending(false);
    }
  };

  const onCodeChange = (nextValue: string) => {
    const digits = nextValue.replace(/\D/g, '').slice(0, 6);
    updateCode(digits);
    setSelection({ start: digits.length, end: digits.length });
    setCodeError(false);
    setError('');
  };

  const secondsLabel = `0${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <PageGradient colors={['#EAF2FF', '#FFFFFF']} style={styles.fill}>
      <SafeAreaView style={styles.fill}>
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            ref={scrollRef}
            removeClippedSubviews={false}
            style={styles.fill}
            onLayout={event => setViewport(event.nativeEvent.layout.height)}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.topBar}>
              <Pressable
                style={styles.backButton}
                onPress={() => navigation.goBack()}
                accessibilityRole="button"
                accessibilityLabel="Go back"
                hitSlop={8}
              >
                <Ionicons name="arrow-back" size={25} color={navy} />
              </Pressable>
            </View>
            <View style={[styles.brand, keyboardVisible && styles.compactBrand]} accessible accessibilityRole="image" accessibilityLabel="YellaRide logo">
              <View style={[styles.badge, keyboardVisible && styles.compactBadge]}>
                <Ionicons name="shield-checkmark" size={keyboardVisible ? 28 : 40} color={blue} />
              </View>
              {!keyboardVisible && <Text style={styles.wordmark} translate={false}>YellaRide</Text>}
            </View>

            <Text style={styles.title}>{isEmail ? 'Verify your email' : 'Verify your number'}</Text>
            <Text style={styles.subtitle}>
              Demo OTP 123456 for
            </Text>

            <View style={styles.contactRow}>
              <View style={styles.contactPill} accessibilityLabel={isEmail ? value : `+91 ${maskedPhone}`}>
                <Ionicons
                  name={isEmail ? 'mail-outline' : 'call'}
                  size={20}
                  color={muted}
                />
                <Text style={styles.contactText} translate={false}>
                  {isEmail ? target : `+91 ${maskedPhone}`}
                </Text>
              </View>
              {!welcomeBack ? (
                <Pressable
                  style={styles.editButton}
                  onPress={() => navigation.goBack()}
                  accessibilityRole="button"
                  accessibilityLabel={isEmail ? 'Edit email address' : 'Edit phone number'}
                  hitSlop={8}
                >
                  <Ionicons name="create-outline" size={19} color={blue} />
                  <Text style={styles.editText}>{'Edit'}</Text>
                </Pressable>
              ) : null}
            </View>

            <View
              collapsable={false}
              style={[styles.card, keyboardVisible && styles.compactCard]}
              onLayout={({ nativeEvent: { layout } }) => setCard({ y: layout.y, height: layout.height })}
            >
              <View style={styles.otpRow} collapsable={false}>
                <View style={styles.boxes} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <View
                      key={index}
                      style={[
                        styles.box,
                        index < code.length && styles.boxFilled,
                        code.length === index && styles.boxActive,
                        codeError && styles.boxError,
                      ]}
                    >
                      <Text translate={false} style={styles.boxText} adjustsFontSizeToFit numberOfLines={1}>{code[index] ?? ''}</Text>
                      {code.length === index && !loading ? (
                        <Animated.View style={[styles.cursor, { opacity: cursorOpacity }]} />
                      ) : null}
                    </View>
                  ))}
                </View>
                <TextInput
                  keyboardAppearance={colors.scheme}
                  ref={inputRef}
                  style={styles.hiddenInput}
                  value={code}
                  selection={selection}
                  onChangeText={onCodeChange}
                  keyboardType="number-pad"
                  maxLength={6}
                  underlineColorAndroid="transparent"
                  caretHidden
                  cursorColor="transparent"
                  selectionColor="transparent"
                  autoCorrect={false}
                  spellCheck={false}
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  accessibilityLabel={`Verification code, ${code.length} of 6 digits entered`}
                  accessibilityHint="Tap to enter the six-digit verification code"
                />
              </View>

              {!!error && <Text style={styles.errorText} accessibilityRole="alert">{error}</Text>}

              <View style={[styles.resendCard, keyboardVisible && styles.compactGap]}>
                <View style={styles.resendPrompt}>
                  <Ionicons name="time-outline" size={21} color={muted} />
                  <Text style={styles.resendPromptText}>Didn&apos;t receive the code?</Text>
                </View>
                {seconds > 0 ? (
                  <Text style={styles.timerText}>Resend OTP in {secondsLabel}</Text>
                ) : (
                  <Pressable
                    onPress={onResend}
                    disabled={resending || loading}
                    accessibilityRole="button"
                    accessibilityLabel="Resend verification code"
                    accessibilityState={{ disabled: resending || loading }}
                    hitSlop={8}
                  >
                    <Text style={[styles.timerText, styles.link]}>{resending ? 'Sending...' : 'Resend OTP'}</Text>
                  </Pressable>
                )}
              </View>

              <Pressable
                style={[
                  styles.verifyButton,
                  keyboardVisible && styles.compactGap,
                  (!isComplete || loading || resending) && styles.verifyDisabled,
                ]}
                onPress={() => { void onVerify(); }}
                disabled={!isComplete || loading || resending}
                accessibilityRole="button"
                accessibilityLabel="Verify and continue"
                accessibilityState={{ disabled: !isComplete || loading || resending, busy: loading }}
              >
                {loading ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.verifyText}>Verify &amp; Continue</Text>
                )}
              </Pressable>
            </View>

            <View style={{ marginTop: noteGap }} onLayout={event => setNoteHeight(event.nativeEvent.layout.height)}>
              <View style={styles.securityNote}>
                <Ionicons name="shield-checkmark-outline" size={19} color={muted} />
                <Text style={styles.securityText}>Your verification code is private and secure.</Text>
              </View>
              <Text style={styles.debugHint}>Local demo. No message sent</Text>
            </View>
          </ScrollView>

        </KeyboardAvoidingView>
      </SafeAreaView>
    </PageGradient>
  );
}

const navy = '#0B1F3A';
const muted = '#596879';
const blue = '#0B57D0';
const danger = '#BB263B';
const shadow = {
  shadowColor: '#163C78', shadowOpacity: 0.1, shadowRadius: 14,
  shadowOffset: { width: 0, height: 5 }, elevation: 4,
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24 },
  topBar: { position: 'absolute', top: 10, left: 16, zIndex: 2 },
  compactBrand: { marginTop: 0, marginBottom: 8 },
  compactBadge: { width: 48, height: 48, borderRadius: 24 },
  compactCard: { marginTop: 12 },
  compactGap: { marginTop: 12 },
  backButton: {
    ...shadow, width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
  brand: { alignItems: 'center', gap: 8, marginTop: 52, marginBottom: 16 },
  badge: {
    ...shadow, width: 72, height: 72, borderRadius: 36, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
  wordmark: { fontSize: 20, fontWeight: '700', color: navy },
  title: { fontSize: 26, fontWeight: '700', color: navy, textAlign: 'center' },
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
  editText: { color: blue, fontWeight: '600', fontSize: 15 },
  card: { ...shadow, backgroundColor: '#FFFFFF', marginTop: 24, borderRadius: 24, padding: 20 },
  otpRow: { height: 56 },
  boxes: { flex: 1, flexDirection: 'row', gap: 8 },
  box: {
    flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center',
    borderRadius: 12, borderWidth: 1, borderColor: '#C7D4E6',
  },
  boxFilled: { borderColor: blue },
  boxActive: { borderColor: blue, borderWidth: 2, backgroundColor: '#EAF2FF' },
  boxError: { borderColor: danger, borderWidth: 2, backgroundColor: '#FFFFFF' },
  boxText: { width: '100%', textAlign: 'center', fontSize: 22, fontWeight: '700', color: navy },
  cursor: { position: 'absolute', width: 2, height: 26, borderRadius: 1, backgroundColor: blue },
  // Hide the native Android text layer too, including autofill and composing text.
  hiddenInput: {
    position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 2,
    opacity: 0.001, padding: 0, borderWidth: 0, color: 'transparent', backgroundColor: 'transparent',
  },
  errorText: { marginTop: 8, fontSize: 13, color: danger, textAlign: 'center' },
  resendCard: { marginTop: 16, alignItems: 'center', gap: 8 },
  resendPrompt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  resendPromptText: { flexShrink: 1, fontSize: 14, textAlign: 'center', color: muted },
  timerText: { fontSize: 14, fontWeight: '600', textAlign: 'center', color: blue },
  link: { textDecorationLine: 'underline' },
  verifyButton: {
    marginTop: 20, minHeight: 54, paddingVertical: 8, borderRadius: 16,
    backgroundColor: blue, alignItems: 'center', justifyContent: 'center',
  },
  verifyDisabled: { backgroundColor: '#A9C4F5' },
  verifyText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  securityNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  securityText: { flexShrink: 1, fontSize: 13, color: muted, textAlign: 'center' },
  debugHint: { marginTop: 8, fontSize: 13, color: muted, textAlign: 'center' },
});
