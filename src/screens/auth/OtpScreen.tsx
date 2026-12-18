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
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import YellaRideLogo from '../../components/brand/YellaRideLogo';
import CitySkylineFooter from '../../components/brand/CitySkylineFooter';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { sendOtp, verifyOtp } from '../../services/auth';
import { getBackendUserId, getProfile, loginAs } from '../../services/userProfile';
import { clearLastAccount, saveLastAccount } from '../../services/authStorage';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Otp'>;

function OtpIllustration() {
  return (
    <Svg width={210} height={148} viewBox="0 0 220 160" accessibilityLabel="Phone displaying an OTP with a security shield">
      <Ellipse cx="110" cy="91" rx="91" ry="62" fill={colors.powerLight} />
      <Circle cx="32" cy="45" r="5" fill="#D9E8FF" />
      <Circle cx="184" cy="49" r="4" fill="#D9E8FF" />
      <Rect x="68" y="17" width="79" height="128" rx="13" fill={colors.surface} stroke={colors.section} strokeWidth="5" />
      <Rect x="94" y="22" width="27" height="5" rx="2.5" fill={colors.section} />
      <Path d="M91 61h49a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8h-18l-11 10v-10H91a8 8 0 0 1-8-8V69a8 8 0 0 1 8-8Z" fill={colors.surface} stroke={colors.section} strokeWidth="4" strokeLinejoin="round" />
      <Path d="M101 76h28M101 85h18" stroke={colors.section} strokeWidth="4" strokeLinecap="round" />
      <Path d="M151 94 179 104v21c0 18-12 28-28 35-16-7-28-17-28-35v-21l28-10Z" fill="#FFC107" stroke={colors.surface} strokeWidth="4" strokeLinejoin="round" />
      <Rect x="143" y="119" width="17" height="14" rx="3" fill={colors.surface} />
      <Path d="M147 119v-4a4.5 4.5 0 0 1 9 0v4" fill="none" stroke={colors.surface} strokeWidth="4" strokeLinecap="round" />
      <Circle cx="151.5" cy="126" r="1.5" fill={colors.section} />
      <Rect x="96" y="134" width="24" height="4" rx="2" fill={colors.section} />
    </Svg>
  );
}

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
      if (!reopeningKeyboard.current) inputRef.current?.blur();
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
    <SafeAreaView style={styles().safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={styles().keyboardArea}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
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
              <Ionicons name="arrow-back" size={25} color={colors.ink} />
            </Pressable>
            <YellaRideLogo />
          </View>

          {!keyboardVisible && (
            <View style={styles().hero}>
              <OtpIllustration />
            </View>
          )}

          <Text style={styles().title}>{isEmail ? 'Verify your email' : 'Verify your number'}</Text>
          <Text style={styles().subtitle}>
            Demo OTP 123456 for
          </Text>

          <View style={[styles().contactRow, keyboardVisible && styles().compactGap]}>
            <View style={styles().contactPill} accessibilityLabel={isEmail ? value : `+91 ${maskedPhone}`}>
              <Ionicons
                name={isEmail ? 'mail-outline' : 'call'}
                size={20}
                color={colors.muted}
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
                <Ionicons name="create-outline" size={19} color={colors.power} />
                <Text style={styles().editText}>{'Edit'}</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={[styles().otpRow, keyboardVisible && styles().compactGap]}>
            <View style={styles().boxes}>
              {Array.from({ length: 6 }).map((_, index) => (
                <View
                  key={index}
                  style={[
                    styles().box,
                    Math.min(code.length, 5) === index && styles().boxActive,
                    codeError && styles().boxError,
                  ]}
                >
                  <Text style={styles().boxText}>{code[index] ?? ''}</Text>
                  {Math.min(code.length, 5) === index && !loading ? (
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
              onChangeText={onCodeChange}
              onPressIn={focusOtpInput}
              keyboardType="number-pad"
              maxLength={6}
              underlineColorAndroid="transparent"
              caretHidden
              textContentType="oneTimeCode"
              autoComplete="sms-otp"
              accessibilityLabel={`Verification code, ${code.length} of 6 digits entered`}
              accessibilityHint="Tap to enter the six-digit verification code"
            />
          </View>

          {!!error && <Text style={styles().errorText}>{error}</Text>}

          <View style={[styles().resendCard, keyboardVisible && styles().compactGap]}>
            <View style={styles().resendPrompt}>
              <Ionicons name="time-outline" size={21} color={colors.muted} />
              <Text style={styles().resendPromptText}>Didn&apos;t receive the code?</Text>
            </View>
            {seconds > 0 ? (
              <Text style={styles().timerText}>Resend OTP in {secondsLabel}</Text>
            ) : (
              <Pressable
                onPress={onResend}
                disabled={resending || loading}
                accessibilityRole="button"
                accessibilityLabel="Resend verification code"
                accessibilityState={{ disabled: resending || loading }}
                hitSlop={8}
              >
                <Text style={styles().timerText}>{resending ? 'Sending...' : 'Resend OTP'}</Text>
              </Pressable>
            )}
          </View>

          <Pressable
            style={[
              styles().verifyButton,
              keyboardVisible && styles().compactGap,
              !isComplete && styles().verifyDisabled,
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
              <Text style={styles().verifyText}>Verify &amp; Continue</Text>
            )}
          </Pressable>

          {!keyboardVisible && (
            <View style={styles().securityNote}>
              <Ionicons name="shield-checkmark-outline" size={19} color={colors.muted} />
              <Text style={styles().securityText}>Your verification code is private and secure.</Text>
            </View>
          )}

          {!keyboardVisible ? <Text style={styles().debugHint}>Local demo. No message sent</Text> : null}
        </ScrollView>

        {!keyboardVisible ? (
          <View style={styles().footer} pointerEvents="none">
            <CitySkylineFooter />
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surface },
  keyboardArea: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
  },
  topBar: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  backButton: {
    position: 'absolute',
    left: 0,
    width: 44,
    height: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  hero: { height: 148, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xs },
  title: { color: colors.ink, fontSize: 27, fontWeight: '800', textAlign: 'center' },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  contactRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  contactPill: {
    minHeight: 46,
    maxWidth: '78%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.largeButton,
    backgroundColor: colors.subtleSurface,
  },
  contactText: { color: colors.ink, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  editButton: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingVertical: spacing.xs },
  editText: { color: colors.power, fontSize: 15, fontWeight: '700' },
  otpRow: { position: 'relative', marginTop: spacing.md },
  compactGap: { marginTop: spacing.sm },
  boxes: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  box: {
    flex: 1,
    height: 56,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  boxActive: { borderColor: colors.power, backgroundColor: colors.powerLight },
  boxError: { borderColor: colors.danger },
  boxText: { color: colors.ink, fontSize: 22, fontWeight: '700' },
  cursor: { width: 2, height: 25, borderRadius: 1, backgroundColor: colors.power, marginLeft: 1 },
  hiddenInput: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    opacity: 0,
    zIndex: 2,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    color: 'transparent',
  },
  errorText: { color: colors.danger, fontSize: 13, textAlign: 'center', marginTop: spacing.xs },
  resendCard: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.button,
    backgroundColor: colors.subtleSurface,
  },
  resendPrompt: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  resendPromptText: { color: colors.ink, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  timerText: { color: colors.power, fontSize: 13, fontWeight: '700', textAlign: 'right' },
  verifyButton: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    borderRadius: radius.button,
    backgroundColor: colors.power,
  },
  verifyDisabled: { backgroundColor: colors.disabledSurface },
  verifyText: { color: colors.white, fontSize: 17, fontWeight: '800' },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  securityText: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  debugHint: { color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: spacing.xs },
  footer: { width: '100%', height: 98, marginTop: 'auto' },
}));
