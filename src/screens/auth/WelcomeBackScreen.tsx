import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
} from '../../i18n/Localized';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, BackHandler, Image, Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getLastAccount, clearLastAccount, type LastAccount } from '../../services/authStorage';
import { sendOtp } from '../../services/auth';
import YellaRideLogo from '../../components/brand/YellaRideLogo';
import SafetyRideIllustration from '../../components/onboarding/illustrations/SafetyRideIllustration';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'WelcomeBack'>;

function AccountCard({ account, displayName }: { account: LastAccount; displayName: string }) {
  return (
    <View style={styles().accountCard}>
      <View
        style={styles().avatarShell}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${displayName}, verified`}
      >
        {account.photo ? (
          <Image
            source={{ uri: account.photo }}
            style={styles().avatarImage}
            resizeMode="cover"
            accessibilityLabel={`${displayName}, verified`}
          />
        ) : (
          <LinearGradient
            colors={['#F1F6FF', '#DDE9FF']}
            style={styles().avatarGradient}
          >
            <Text style={styles().avatarInitial} translate={false}>
              {account.initial || displayName.charAt(0).toUpperCase()}
            </Text>
          </LinearGradient>
        )}
        <View style={styles().verifiedBadge}>
          <Ionicons name="checkmark" size={13} color={colors.white} />
        </View>
      </View>

      <Text
        style={styles().accountName}
        numberOfLines={1}
        ellipsizeMode="tail"
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {displayName}
      </Text>
      <View
        style={styles().phonePill}
        accessible
        accessibilityRole="text"
        accessibilityLabel={`Phone number ${account.maskedPhone}`}
      >
        <Ionicons name="call-outline" size={16} color={colors.muted} />
        <Text style={styles().phoneText} translate={false}>{account.maskedPhone}</Text>
      </View>
    </View>
  );
}

function AnimatedEntry({ children, delay }: { children: ReactNode; delay: number }) {
  const opacity = useSharedValue(0);
  const offset = useSharedValue(16);
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: offset.get() }],
  }));

  useEffect(() => {
    opacity.set(withDelay(delay, withTiming(1, { duration: 300 })));
    offset.set(withDelay(delay, withTiming(0, { duration: 300 })));
  }, [delay, opacity, offset]);

  return <Animated.View style={[styles().entry, animatedStyle]}>{children}</Animated.View>;
}

function PrimaryButton({
  displayName,
  loading,
  disabled,
  onPress,
}: {
  displayName: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));
  const disabledState = disabled || loading;
  const visuallyDisabled = disabled && !loading;

  const onPressIn = () => {
    scale.set(withTiming(0.98, { duration: 90 }));
  };
  const onPressOut = () => {
    scale.set(withTiming(1, { duration: 120 }));
  };
  const onPressWithHaptic = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch((error: unknown) => {
      console.warn('Welcome Back haptic feedback failed:', error);
    });
    onPress();
  };

  return (
    <Animated.View style={[styles().primaryButtonWrap, scaleStyle]}>
      <Pressable
        style={[styles().primaryButton, visuallyDisabled && styles().primaryButtonDisabled]}
        onPress={onPressWithHaptic}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabledState}
        accessibilityRole="button"
        accessibilityLabel={`Continue as ${displayName}`}
        accessibilityState={{ disabled: disabledState, busy: loading }}
      >
        <LinearGradient
          colors={visuallyDisabled ? ['#A9C3FF', '#A9C3FF'] : ['#0A5BD8', '#0047B8']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles().primaryGradient}
        >
          {loading ? (
            <View style={styles().loadingButtonContent}>
              <ActivityIndicator color={colors.white} />
              <Text style={styles().primaryText}>Sending code...</Text>
            </View>
          ) : (
            <>
              <Text
                style={[styles().primaryText, styles().primaryLabel]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                Continue as {displayName}
              </Text>
              <Ionicons
                name="arrow-forward"
                size={20}
                color={colors.white}
                style={styles().primaryArrow}
              />
            </>
          )}
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

function SecondaryButton({ onPress }: { onPress: () => void }) {
  const scale = useSharedValue(1);
  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <Animated.View style={[styles().secondaryButtonWrap, scaleStyle]}>
      <Pressable
        style={styles().secondaryButton}
        onPress={onPress}
        onPressIn={() => { scale.set(withTiming(0.98, { duration: 90 })); }}
        onPressOut={() => { scale.set(withTiming(1, { duration: 120 })); }}
        accessibilityRole="button"
        accessibilityLabel="Use another account"
      >
        <Ionicons name="person-add-outline" size={18} color={colors.power} style={styles().secondaryIcon} />
        <Text style={styles().secondaryText}>Use another account</Text>
      </Pressable>
    </Animated.View>
  );
}

function TextLinkButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles().removeButton, pressed && styles().removeButtonPressed]}
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Remove this account from this device"
    >
      <Ionicons name="trash-outline" size={17} color="#6B7280" />
      <Text style={styles().removeText}>Remove this account from this device</Text>
    </Pressable>
  );
}

export default function WelcomeBackScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [account, setAccount] = useState<LastAccount | null>(null);
  const [loadingAccount, setLoadingAccount] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  const heroHeight = height < 700 ? 130 : Math.min(220, Math.max(180, height * 0.24));
  const cardOpacity = useSharedValue(0);
  const cardOffset = useSharedValue(16);
  const cardAnimation = useAnimatedStyle(() => ({
    opacity: cardOpacity.get(),
    transform: [{ translateY: cardOffset.get() }],
  }));

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    let active = true;
    getLastAccount().then(async (saved) => {
      if (!active) return;
      if (!saved) {
        const done = await AsyncStorage.getItem('onboardingDone');
        if (active) {
          navigation.reset({
            index: 0,
            routes: [{ name: done === 'true' ? 'Login' : 'Language' }],
          });
        }
        return;
      }
      setAccount(saved);
    }).catch((loadError: unknown) => {
      console.error('Loading the saved account failed:', loadError);
      if (active) setError('Could not load the saved account. Please try again.');
    }).finally(() => {
      if (active) setLoadingAccount(false);
    });
    return () => { active = false; };
  }, [navigation]);

  useEffect(() => {
    if (loadingAccount) return;
    cardOpacity.set(withTiming(1, { duration: 300 }));
    cardOffset.set(withTiming(0, { duration: 300 }));
  }, [loadingAccount, cardOpacity, cardOffset]);

  const continueAsAccount = async () => {
    if (!account || sending) return;
    setSending(true);
    setError('');
    try {
      const result = await sendOtp(account.phone, 'phone');
      if (!result.success) {
        setError('Could not send the OTP. Check your connection and try again.');
        return;
      }
      navigation.navigate('Otp', {
        method: 'phone',
        value: account.phone,
        welcomeBack: true,
      });
    } catch {
      setError('Could not send the OTP. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  const removeAccount = () => setRemoveConfirmOpen(true);

  const confirmRemoveAccount = async () => {
    setRemoveConfirmOpen(false);
    try {
      await clearLastAccount();
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } catch (removeError: unknown) {
      console.error('Removing the saved account failed:', removeError);
      setError('Could not remove the saved account. Please try again.');
    }
  };

  const displayName = account?.name.trim() || account?.phone || 'there';

  if (loadingAccount) {
    return (
      <LinearGradient colors={['#F7FAFF', '#FFFFFF']} style={styles().loading}>
        <SafeAreaView edges={['top', 'right', 'bottom', 'left']}>
          <ActivityIndicator color={colors.power} />
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <SafeAreaView style={styles().safeArea} edges={['top', 'left', 'right']}>
      <LinearGradient colors={['#F7FAFF', '#FFFFFF']} style={styles().container}>
        <ScrollView
          contentContainerStyle={[
            styles().scrollContent,
            { paddingBottom: Math.max(insets.bottom, spacing.sm) + spacing.md },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles().header}>
            <YellaRideLogo />
          </View>

          <Animated.View style={[styles().middle, cardAnimation]}>
            {account ? (
              <>
                <View style={[styles().hero, { height: heroHeight }]}>
                  <SafetyRideIllustration />
                </View>
                <Text style={styles().title}>Welcome back</Text>
                <Text style={styles().subtitle}>Continue with your saved account</Text>
                <AccountCard account={account} displayName={displayName} />
                <View style={styles().verificationNote}>
                  <Ionicons name="shield-checkmark-outline" size={19} color={colors.power} />
                  <Text style={styles().description}>
                    We&apos;ll send a one-time code to verify it&apos;s you.
                  </Text>
                </View>
              </>
            ) : (
              <Text style={styles().error}>{error || 'Could not load the saved account.'}</Text>
            )}
          </Animated.View>

          <View style={styles().flexibleSpace} />

          <View style={styles().actions}>
            {!!error && account ? <Text style={styles().error}>{error}</Text> : null}
            <AnimatedEntry delay={300}>
              <PrimaryButton
                displayName={displayName}
                loading={sending}
                disabled={!account}
                onPress={continueAsAccount}
              />
            </AnimatedEntry>
            <AnimatedEntry delay={400}>
              <SecondaryButton onPress={() => setOptionsOpen(true)} />
            </AnimatedEntry>
            {account ? (
              <AnimatedEntry delay={500}>
                <TextLinkButton onPress={removeAccount} />
              </AnimatedEntry>
            ) : (
              <AnimatedEntry delay={500}>
                <Pressable
                  style={styles().fallbackLogin}
                  onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Login' }] })}
                  accessibilityRole="button"
                  accessibilityLabel="Log in with another number"
                >
                  <Text style={styles().secondaryText}>Log in with another number</Text>
                </Pressable>
              </AnimatedEntry>
            )}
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
          </View>
        </ScrollView>
      </LinearGradient>

      <Modal
        visible={optionsOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setOptionsOpen(false)}
      >
        <View style={styles().modalFill}>
          <Pressable
            style={styles().backdrop}
            onPress={() => setOptionsOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close account options"
          />
          <View style={[styles().sheet, { paddingBottom: insets.bottom + spacing.md }]}>
            <View style={styles().handle} />
            <Text style={styles().sheetTitle}>Use another account</Text>
            <Pressable
              style={styles().option}
              onPress={() => {
                setOptionsOpen(false);
                navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
              }}
              accessibilityRole="button"
              accessibilityLabel="Log in with another number"
            >
              <Ionicons name="call-outline" size={23} color={colors.power} />
              <Text style={styles().optionText}>Log in with another number</Text>
            </Pressable>
            <Pressable
              style={styles().option}
              onPress={() => {
                setOptionsOpen(false);
                navigation.reset({
                  index: 0,
                  routes: [{ name: 'Login', params: { createAccount: true } }],
                });
              }}
              accessibilityRole="button"
              accessibilityLabel="Create a new account"
            >
              <Ionicons name="person-add-outline" size={23} color={colors.power} />
              <Text style={styles().optionText}>Create a new account</Text>
            </Pressable>
            <Pressable
              style={styles().cancel}
              onPress={() => setOptionsOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Cancel account options"
            >
              <Text style={styles().cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={removeConfirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRemoveConfirmOpen(false)}
      >
        <View style={styles().confirmLayer}>
          <Pressable
            style={styles().confirmBackdrop}
            onPress={() => setRemoveConfirmOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Cancel account removal"
          />
          <View style={styles().confirmCard} accessibilityViewIsModal>
            <View style={styles().confirmIcon}>
              <Ionicons name="trash-outline" size={23} color={colors.danger} />
            </View>
            <Text style={styles().confirmTitle}>Remove this account from this device?</Text>
            <Text style={styles().confirmDescription}>
              You will need to enter your phone number next time you log in.
            </Text>
            <View style={styles().confirmActions}>
              <Pressable
                style={[styles().confirmButton, styles().confirmCancel]}
                onPress={() => setRemoveConfirmOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
              >
                <Text style={styles().confirmCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles().confirmButton, styles().confirmRemove]}
                onPress={() => { void confirmRemoveAccount(); }}
                accessibilityRole="button"
                accessibilityLabel="Remove"
              >
                <Text style={styles().confirmRemoveText}>Remove</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  container: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  header: { minHeight: 46, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  middle: { width: '100%', alignItems: 'center', paddingTop: spacing.xs },
  hero: { width: '100%', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  title: { color: '#0F1A3A', fontSize: 28, lineHeight: 34, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: '#6B7280', fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: spacing.xs, marginBottom: spacing.md },
  flexibleSpace: { flexGrow: 1, minHeight: spacing.md },
  accountCard: {
    width: '100%',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 3,
    shadowColor: '#0F1A3A',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
  },
  avatarShell: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: colors.white,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#164A9C',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    marginBottom: spacing.sm,
  },
  avatarGradient: { width: 90, height: 90, borderRadius: 45, alignItems: 'center', justifyContent: 'center' },
  avatarImage: { width: 90, height: 90, borderRadius: 45 },
  avatarInitial: { color: colors.power, fontSize: 38, fontWeight: '800' },
  verifiedBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 27,
    height: 27,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.white,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountName: { width: '100%', color: colors.ink, fontSize: 22, lineHeight: 28, fontWeight: '800', textAlign: 'center' },
  phonePill: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: 20,
    backgroundColor: '#F3F6FB',
  },
  phoneText: { color: colors.ink, fontSize: 14, marginLeft: spacing.sm },
  verificationNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  description: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginLeft: spacing.sm, flexShrink: 1 },
  error: { width: '100%', color: colors.danger, fontSize: 13, textAlign: 'center', marginBottom: spacing.sm },
  actions: { width: '100%', alignItems: 'center' },
  entry: { width: '100%' },
  primaryButtonWrap: { width: '100%', marginTop: spacing.sm },
  primaryButton: {
    width: '100%',
    minHeight: 56,
    borderRadius: radius.pill,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#0B2E8A',
    shadowOpacity: 0.18,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
  },
  primaryButtonDisabled: { elevation: 0 },
  primaryGradient: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  loadingButtonContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  primaryText: { color: colors.white, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  primaryLabel: { position: 'absolute', left: 42, right: 42 },
  primaryArrow: { position: 'absolute', right: spacing.md },
  secondaryButtonWrap: { width: '100%', marginTop: spacing.sm },
  secondaryButton: {
    width: '100%',
    minHeight: 52,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.power,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryIcon: { position: 'absolute', left: spacing.md },
  secondaryText: { color: colors.power, fontSize: 15, fontWeight: '700' },
  removeButton: {
    width: '100%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  removeButtonPressed: { opacity: 0.72 },
  removeText: { flexShrink: 1, color: '#6B7280', fontSize: 14, marginLeft: spacing.sm, textAlign: 'center' },
  fallbackLogin: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  supportSection: { width: '100%', marginTop: spacing.sm, paddingTop: spacing.xs },
  divider: { height: 1, backgroundColor: colors.border },
  supportRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  supportText: { color: colors.muted, fontSize: 14 },
  supportLink: { color: colors.power, fontSize: 14, fontWeight: '700' },
  modalFill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.largeCard,
    borderTopRightRadius: radius.largeCard,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.md },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginBottom: spacing.sm },
  option: { minHeight: 58, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.divider },
  optionText: { marginLeft: spacing.md, color: colors.ink, fontSize: 16, fontWeight: '600' },
  cancel: { alignItems: 'center', paddingVertical: spacing.md },
  cancelText: { color: colors.muted, fontSize: 16, fontWeight: '700' },
  confirmLayer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  confirmBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,26,58,0.42)' },
  confirmCard: {
    width: '100%', maxWidth: 420, padding: spacing.lg, borderRadius: 20,
    backgroundColor: colors.surface, alignItems: 'center',
  },
  confirmIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.dangerSurface, alignItems: 'center', justifyContent: 'center' },
  confirmTitle: { marginTop: spacing.md, color: colors.ink, fontSize: 19, lineHeight: 25, fontWeight: '800', textAlign: 'center' },
  confirmDescription: { marginTop: spacing.xs, color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  confirmActions: { width: '100%', flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  confirmButton: { flex: 1, minHeight: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  confirmCancel: { backgroundColor: colors.subtleSurface },
  confirmRemove: { backgroundColor: colors.danger },
  confirmCancelText: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  confirmRemoveText: { color: colors.white, fontSize: 14, fontWeight: '800' },
}));
