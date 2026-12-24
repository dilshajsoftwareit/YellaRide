import { PageGradient } from '../theme/AppBackground';
import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../i18n/Localized';
import { useRef, useState } from 'react';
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
  const pending = useRef(false);
  const [loading, setLoading] = useState(false);
  const copy = permissionCopy[kind];

  const runAction = async (action: 'allow' | 'skip') => {
    if (pending.current) return;
    pending.current = true;
    if (action === 'allow') setLoading(true);
    try {
      await (action === 'allow' ? onAllow() : onSkip());
    } finally {
      pending.current = false;
      setLoading(false);
    }
  };

  const waiting = loading && kind === 'notifications';
  const actions = (
    <>
      <Pressable
        style={[ui.primaryButton, loading && !waiting && ui.buttonBusy]}
        onPress={() => { void runAction('allow'); }}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel={waiting ? 'Please wait...' : copy.allowLabel}
        accessibilityState={{ busy: loading, disabled: loading }}
      >
        {loading ? (
          <>
            <ActivityIndicator color="#FFFFFF" size={waiting ? 'large' : 'small'} />
            {waiting && <Text style={ui.primaryButtonText} accessibilityLiveRegion="polite">Please wait...</Text>}
          </>
        ) : (
          <>
            <Ionicons name={copy.allowIcon} size={22} color="#FFFFFF" />
            <Text style={ui.primaryButtonText}>{copy.allowLabel}</Text>
          </>
        )}
      </Pressable>

      <Pressable
        style={ui.secondaryButton}
        onPress={() => { void runAction('skip'); }}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel="Not now"
        accessibilityState={{ disabled: loading }}
      >
        <Text style={ui.secondaryButtonText}>Not now</Text>
      </Pressable>

      <View
        style={ui.privacyCard}
        accessible
        accessibilityLabel={`Privacy note. ${copy.privacy}`}
      >
        <Ionicons name="shield-checkmark-outline" size={16} color={muted} />
        <Text style={ui.privacyText}>{copy.privacy}</Text>
      </View>
    </>
  );

  return (
    <PermissionLayout kind={kind} title={title} body={body} onBack={onBack}>
      {actions}
    </PermissionLayout>
  );
}

const navy = '#0B1F3A';
const muted = '#596879';
const blue = '#0B57D0';

type LayoutProps = Pick<Props, 'kind' | 'title' | 'body' | 'onBack'> & { children: React.ReactNode };

function PermissionLayout({ kind, title, body, onBack, children }: LayoutProps) {
  const insets = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions();
  const available = height - insets.top - insets.bottom;
  const size = available < 760 || width < 360 || fontScale > 1.15 ? 110 : 160;
  const [actionHeight, setActionHeight] = useState(0);
  // On very short displays, let the actions scroll too so the body remains reachable.
  const scrollActions = actionHeight > available * 0.5;
  const actions = (
    <View style={ui.actions} onLayout={event => setActionHeight(event.nativeEvent.layout.height)}>
      {children}
    </View>
  );

  return (
    <PageGradient
      colors={['#EAF2FF', '#FFFFFF']}
      style={{
        flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16,
        paddingLeft: insets.left, paddingRight: insets.right,
      }}
    >
      <View style={ui.header}>
        {onBack ? (
          <Pressable style={ui.back} accessibilityRole="button" accessibilityLabel="Go back" onPress={onBack} hitSlop={8}>
            <Ionicons name="arrow-back" size={24} color={navy} />
          </Pressable>
        ) : <View style={ui.spacer} />}
        <View style={ui.brand} accessible accessibilityRole="image" accessibilityLabel="YellaRide logo">
          <Ionicons name="location-sharp" size={30} color="#FFC107" />
          <Text style={ui.wordmark} translate={false} numberOfLines={1} adjustsFontSizeToFit>YellaRide</Text>
        </View>
        <View style={ui.spacer} />
      </View>

      <ScrollView style={ui.scroll} contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <View style={ui.body}>
          <View style={[ui.ring, ui.outer, { width: size, height: size }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={[ui.ring, ui.middle]}>
              <View style={[ui.ring, ui.inner]}>
                {kind === 'notifications' ? (
                  <View>
                    <Ionicons name="notifications" size={Math.round(size * 0.42)} color={blue} />
                    <View style={ui.badge} />
                  </View>
                ) : (
                  <Ionicons name="location-sharp" size={Math.round(size * 0.44)} color="#FFC107" />
                )}
              </View>
            </View>
          </View>
          <Text style={ui.title}>{title}</Text>
          <Text style={ui.description}>{body}</Text>
          <View style={ui.benefits}>
            {permissionCopy[kind].features.map(({ icon, label }, index) => (
              <View key={label} style={[ui.row, index > 0 && ui.divider]}>
                <View style={ui.icon}>
                  <Ionicons name={icon} size={22} color={blue} />
                </View>
                <Text style={ui.label}>{label}</Text>
              </View>
            ))}
          </View>
        </View>
        {scrollActions && actions}
      </ScrollView>
      {!scrollActions && actions}
    </PageGradient>
  );
}

const shadow = {
  shadowColor: '#163C78', shadowOpacity: 0.1, shadowRadius: 14,
  shadowOffset: { width: 0, height: 5 }, elevation: 4,
};
const action = {
  minHeight: 54, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 16,
  flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
} as const;

const ui = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  back: {
    ...shadow, width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
  spacer: { width: 44 },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  wordmark: { flexShrink: 1, fontSize: 22, fontWeight: '800', color: navy },
  scroll: { flex: 1 },
  content: { flexGrow: 1 },
  body: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 16 },
  ring: { borderRadius: 100, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  outer: { alignSelf: 'center', backgroundColor: '#E4EFFF', borderColor: '#D7E8FF' },
  middle: { width: '78%', height: '78%', backgroundColor: '#D4E6FF', borderColor: '#C6DEFF' },
  inner: { width: '72%', height: '72%', backgroundColor: '#BDD9FF', borderColor: '#ACCEFF' },
  badge: {
    position: 'absolute', top: '8%', right: '8%', width: '25%', aspectRatio: 1,
    borderRadius: 12, backgroundColor: '#FFC107', borderColor: '#FFFFFF', borderWidth: 2,
  },
  title: { marginTop: 16, fontSize: 26, fontWeight: '700', textAlign: 'center', color: navy },
  description: { marginTop: 8, paddingHorizontal: 8, color: muted, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  benefits: { ...shadow, marginTop: 20, paddingHorizontal: 16, borderRadius: 20, backgroundColor: '#FFFFFF' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#D6DFED' },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF2FF' },
  label: { flex: 1, color: navy, fontSize: 15, fontWeight: '500' },
  actions: { flexShrink: 0, paddingHorizontal: 16, paddingTop: 8 },
  buttonBusy: { opacity: 0.8 },
  primaryButton: { ...action, backgroundColor: blue },
  primaryButtonText: { flexShrink: 1, color: '#FFFFFF', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  secondaryButton: { ...action, marginTop: 12 },
  secondaryButtonText: { flexShrink: 1, fontSize: 16, fontWeight: '600', color: blue, textAlign: 'center' },
  privacyCard: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 8 },
  privacyText: { flexShrink: 1, fontSize: 12, lineHeight: 17, textAlign: 'center', color: muted },
});
