import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import YellaRideLogo from './brand/YellaRideLogo';
import CitySkylineFooter from './brand/CitySkylineFooter';
import PermissionHeroIllustration from './auth/PermissionHeroIllustration';
import { colors, spacing, radius } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

type PermissionKind = 'location' | 'notifications';
type Feature = { icon: keyof typeof Ionicons.glyphMap; label: string };
type Props = {
  kind: PermissionKind;
  title: string;
  body: string;
  onAllow: () => void | Promise<void>;
  onSkip: () => void | Promise<void>;
  onBack?: () => void;
};

const permissionCopy: Record<PermissionKind, {
  allowIcon: keyof typeof Ionicons.glyphMap;
  allowLabel: string;
  features: Feature[];
  privacy: string;
}> = {
  location: {
    allowIcon: 'locate-outline',
    allowLabel: 'Allow location',
    features: [
      { icon: 'locate-outline', label: 'Auto-detect your location' },
      { icon: 'flash-outline', label: 'Faster bookings' },
      { icon: 'git-branch-outline', label: 'More accurate pickups & ETAs' },
    ],
    privacy: 'Your location is used only to find pickup points, show nearby drivers and give accurate trip details. We never share your location without your permission.',
  },
  notifications: {
    allowIcon: 'notifications-outline',
    allowLabel: 'Allow notifications',
    features: [
      { icon: 'time-outline', label: 'Pickup reminders' },
      { icon: 'car-outline', label: 'Ride updates' },
    ],
    privacy: 'You can change this anytime in your phone settings.',
  },
};

export function showPermissionSettingsAlert(title: string, message: string): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => resolve();
    localizedAlert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: finish },
      {
        text: 'Open Settings',
        onPress: () => {
          void Linking.openSettings()
            .then(finish)
            .catch(() => {
              localizedAlert('Settings unavailable', 'Open your device settings to change this permission.', [
                { text: 'OK', onPress: finish },
              ], { cancelable: false });
            });
        },
      },
    ], { cancelable: false });
  });
}

export default function PermissionScreen({
  kind, title, body, onAllow, onSkip, onBack,
}: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [loading, setLoading] = useState(false);
  const copy = permissionCopy[kind];
  const showFooter = height >= 650;
  const footerHeight = showFooter ? 104 : 0;
  const heroHeight = height < 650
    ? Math.max(126, height * 0.2)
    : Math.min(244, Math.max(172, height * 0.27));

  const allow = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await onAllow();
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={colors.scheme === 'dark' ? [colors.background, colors.surface] : ['#F7FAFF', '#FFFFFF']}
      style={styles().container}
    >
      <ScrollView
        contentContainerStyle={[
          styles().content,
          {
            paddingTop: insets.top + spacing.sm,
            paddingBottom: insets.bottom + footerHeight + spacing.md,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles().header}>
          {onBack ? (
            <Pressable
              style={styles().headerButton}
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={8}
            >
              <Ionicons name="arrow-back" size={23} color={colors.ink} />
            </Pressable>
          ) : <View style={styles().headerSpacer} />}
          <YellaRideLogo style={styles().logo} />
          <View style={styles().headerSpacer} />
        </View>

        <View
          style={[styles().hero, { height: heroHeight }]}
          accessible
          accessibilityRole="image"
          accessibilityLabel={kind === 'location'
            ? 'Illustration of a pickup map, location pin, and YellaRide taxi'
            : 'Illustration of a ride reminder notification, bell, and YellaRide taxi'}
        >
          <PermissionHeroIllustration variant={kind} />
        </View>

        <Text style={styles().title}>{title}</Text>
        <Text style={styles().body}>{body}</Text>

        <View style={[styles().features, kind === 'notifications' && styles().featuresTwo]}>
          {copy.features.map((feature, index) => (
            <View style={styles().featureCell} key={feature.label}>
              <View
                style={styles().feature}
                accessible
                accessibilityLabel={feature.label}
              >
                <View style={styles().featureTile}>
                  <Ionicons name={feature.icon} size={23} color={colors.power} />
                </View>
                <Text style={styles().featureLabel}>{feature.label}</Text>
              </View>
              {index < copy.features.length - 1 && <View style={styles().featureDivider} />}
            </View>
          ))}
        </View>

        <Pressable
          style={[styles().primaryButton, loading && styles().buttonBusy]}
          onPress={() => { void allow(); }}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={copy.allowLabel}
          accessibilityState={{ busy: loading, disabled: loading }}
        >
          {loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Ionicons name={copy.allowIcon} size={22} color={colors.white} />
              <Text style={styles().primaryButtonText}>{copy.allowLabel}</Text>
            </>
          )}
        </Pressable>

        <Pressable
          style={styles().secondaryButton}
          onPress={() => { void onSkip(); }}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="Not now"
          accessibilityState={{ disabled: loading }}
        >
          <Ionicons name="close-outline" size={21} color={colors.power} />
          <Text style={styles().secondaryButtonText}>Not now</Text>
        </Pressable>

        <View
          style={styles().privacyCard}
          accessible
          accessibilityLabel={`Privacy note. ${copy.privacy}`}
        >
          <Ionicons name="shield-checkmark-outline" size={23} color={colors.section} />
          <Text style={styles().privacyText}>{copy.privacy}</Text>
        </View>
      </ScrollView>

      {showFooter && (
        <View pointerEvents="none" style={[styles().footer, { height: footerHeight }]}>
          <CitySkylineFooter />
        </View>
      )}
    </LinearGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: spacing.lg },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: { width: 44, height: 44 },
  logo: { flex: 1 },
  hero: { width: '100%', marginBottom: spacing.xs },
  title: {
    color: colors.ink,
    fontSize: 27,
    lineHeight: 34,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  body: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  features: {
    flexDirection: 'row',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    minHeight: 92,
  },
  featuresTwo: { marginHorizontal: spacing.lg },
  featureCell: { flex: 1, flexDirection: 'row', alignItems: 'stretch' },
  feature: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', paddingHorizontal: 3 },
  featureTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.powerLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureLabel: {
    color: colors.ink,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 6,
  },
  featureDivider: { width: 1, backgroundColor: colors.border, marginVertical: 8 },
  primaryButton: {
    height: 56,
    width: '100%',
    borderRadius: 28,
    backgroundColor: '#0050C8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonBusy: { opacity: 0.8 },
  primaryButtonText: { color: colors.white, fontSize: 16, fontWeight: '800' },
  secondaryButton: {
    height: 52,
    width: '100%',
    borderWidth: 1.5,
    borderColor: colors.power,
    borderRadius: 26,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  secondaryButtonText: { color: colors.power, fontSize: 15, fontWeight: '700' },
  privacyCard: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.card,
    backgroundColor: colors.subtleSurface,
    marginTop: spacing.md,
  },
  privacyText: { flex: 1, color: colors.muted, fontSize: 12, lineHeight: 17 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
}));
