import { useAppTheme } from '../theme/ThemeProvider';
import { themedStyles } from '../theme/runtime';
import { colors } from '../theme/colors';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { localizedAlert, LocalizedText as Text, LocalizedPressable as Pressable } from '../i18n/Localized';
import YellaRideLogo from './brand/YellaRideLogo';
import PermissionArt from './onboarding/PermissionArt';

type PermissionKind = 'location' | 'notifications';
type Feature = { icon: keyof typeof Ionicons.glyphMap; label: string };
type Props = {
  kind: PermissionKind;
  title: string;
  body: string;
  onChoose: (allow: boolean) => Promise<void>;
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
      { icon: 'git-branch-outline', label: 'Accurate pickups & ETAs' },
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

const entrance = FadeInDown.duration(300);

export default function PermissionScreen({ kind, title, body, onChoose }: Props) {
  useAppTheme();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [actionHeight, setActionHeight] = useState(0);
  const { top, bottom } = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const copy = permissionCopy[kind];
  const location = kind === 'location';
  const scrollActions = actionHeight > (height - top - bottom) * 0.48;

  async function choose(allow: boolean) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await onChoose(allow);
    } catch (error) {
      pending.current = false;
      setBusy(false);
      console.warn('Permission onboarding failed', error);
      localizedAlert('Could not continue', 'Please try again.');
    }
  }

  const actions = (
    <View style={ui().actions} onLayout={event => setActionHeight(event.nativeEvent.layout.height)}>
      <Pressable accessibilityRole="button" accessibilityState={{ busy, disabled: busy }}
        disabled={busy} onPress={() => void choose(true)} style={ui().primary}>
        <Ionicons name={copy.allowIcon} size={22} color="#FFFFFF" />
        <Text style={ui().primaryText}>{copy.allowLabel}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => void choose(false)} style={ui().skip}>
        <Text style={ui().skipText}>Not now</Text>
      </Pressable>
      <View style={ui().privacy}>
        <Ionicons name="shield-checkmark-outline" size={17} color="#41648D" />
        <Text style={ui().note}>{copy.privacy}</Text>
      </View>
    </View>
  );

  return (
    <View style={[ui().screen, { paddingTop: top + 8, paddingBottom: bottom + 12 }]}>
      <ScrollView style={ui().scroll} contentContainerStyle={ui().content} showsVerticalScrollIndicator={false}>
        <YellaRideLogo />
        <View style={ui().progress} accessibilityRole="progressbar" accessible
          accessibilityLabel={location ? 'Step 1 of 2' : 'Step 2 of 2'}
          accessibilityValue={{ min: 0, max: 2, now: location ? 1 : 2 }}>
          <View style={ui().track}><View style={[ui().fill, { width: location ? '50%' : '100%' }]} /></View>
          <Text style={ui().step}>{location ? 'Step 1 of 2' : 'Step 2 of 2'}</Text>
        </View>
        <Animated.View entering={reduced ? undefined : entrance} style={ui().main}>
          <PermissionArt location={location} />
          <View style={ui().copy}>
            <Text accessibilityRole="header" style={ui().title}>{title}</Text>
            <Text style={ui().body} numberOfLines={fontScale > 1.2 ? undefined : 3}>{body}</Text>
          </View>
          <View style={ui().cards}>
            {copy.features.map(feature => (
              <View key={feature.label} style={ui().card}>
                <View style={ui().icon}><Ionicons name={feature.icon} size={21} color={colors.primary} /></View>
                <Text style={ui().feature}>{feature.label}</Text>
              </View>
            ))}
          </View>
        </Animated.View>
        {scrollActions && actions}
      </ScrollView>
      {!scrollActions && actions}
    </View>
  );
}

const ui = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20 },
  scroll: { flex: 1, marginHorizontal: -20 },
  content: { flexGrow: 1, paddingHorizontal: 20 },
  progress: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, marginTop: 14 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.primarySoft },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  step: { color: '#365474', fontSize: 13, fontWeight: '600' },
  main: { flexGrow: 1, justifyContent: 'space-evenly', paddingBottom: 14 },
  copy: { gap: 8, marginBottom: 20 },
  title: { textAlign: 'center', fontSize: 28, fontWeight: '700', color: '#0B1F3A' },
  body: { color: '#596879', fontSize: 16, textAlign: 'center', paddingHorizontal: 6 },
  cards: { gap: 10 },
  card: {
    paddingHorizontal: 14, paddingVertical: 9, minHeight: 54, borderRadius: 16,
    backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 12,
    boxShadow: '0px 3px 12px rgba(25,64,111,0.09)',
  },
  icon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  feature: { flex: 1, fontSize: 15, fontWeight: '600', color: '#0B1F3A' },
  actions: { paddingTop: 10 },
  primary: {
    backgroundColor: colors.primary, minHeight: 56, borderRadius: 28, paddingVertical: 12, paddingHorizontal: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  primaryText: { flexShrink: 1, fontSize: 17, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  skip: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
  skipText: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  privacy: { flexDirection: 'row', gap: 7, justifyContent: 'center', alignItems: 'flex-start', paddingHorizontal: 4 },
  note: { color: '#596879', fontSize: 12, flexShrink: 1 },
}));
