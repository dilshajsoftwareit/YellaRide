import { colors as theme } from '../theme/colors';
import { useRef } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat,
  withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Image, Path } from 'react-native-svg';
import { LocalizedText as Text } from '../i18n/Localized';
import { claimInvitation } from '../games/rewards';

const logo = require('../../assets/plan/logo-pin.png');
const navy = '#0B1F3A';
const colors = ['#FFE167', '#FFFFFF', '#72F1CD', '#FF99C6'];
const confetti = [
  [-125, -32], [-94, -14], [-69, -44], [-114, 14], [-79, 35], [-138, 42],
  [119, -39], [91, -18], [132, 11], [86, 27], [116, 46], [53, -46],
] as const;

function Sprinkle({ index, burst }: { index: number; burst: SharedValue<number> }) {
  const [x, y] = confetti[index];
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, burst.value * 3),
    transform: [
      { translateX: x * burst.value },
      { translateY: y * burst.value - 18 * Math.sin(burst.value * Math.PI) },
      { rotate: `${(index * 47 + burst.value * 130)}deg` },
    ],
  }));
  return (
    <Animated.View style={[ui.sprinkle, {
      height: index % 3 === 0 ? 5 : 11, backgroundColor: colors[index % colors.length],
    }, style]} />
  );
}

// Cut the actual puzzle artwork along matching tabs so the last piece fits exactly.
const seam = 'M81 0V28C81 37 67 21 67 39C67 56 81 41 81 50V82H106C116 82 100 68 118 68C136 68 120 82 130 82H163';
function LogoPuzzle({ snap }: { snap: SharedValue<number> }) {
  const piece = useAnimatedStyle(() => ({
    transform: [
      { translateX: 42 * (1 - snap.value) },
      { translateY: -19 * (1 - snap.value) },
      { rotate: `${18 * (1 - snap.value)}deg` },
    ],
  }));
  return (
    <View style={ui.logo}>
      <Svg width={124} height={156} viewBox="0 0 163 206">
        <Defs><ClipPath id="base"><Path d={seam + 'V206H0V0Z'} /></ClipPath></Defs>
        <Image href={logo} width={163} height={206} clipPath="url(#base)" />
        <Path d="M0 82H29C38 82 23 96 40 96C57 96 42 82 51 82H81V109C81 118 95 103 95 120C95 137 81 122 81 131V150"
          stroke="#FFFFFF" strokeWidth={3} fill="none" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, piece]}>
        <Svg width={124} height={156} viewBox="0 0 163 206">
          <Defs><ClipPath id="last"><Path d={seam + 'V0Z'} /></ClipPath></Defs>
          <Image href={logo} width={163} height={206} clipPath="url(#last)" />
          <Path d={seam} stroke="#FFFFFF" strokeWidth={3} fill="none" />
        </Svg>
      </Animated.View>
    </View>
  );
}

type Props = { rideId: string; onClose: (play: boolean) => void };

export default function RideGamePopup({ rideId, onClose }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const shown = useRef(false);
  const closing = useRef(false);
  const reduced = useReducedMotion();
  const scale = useSharedValue(reduced ? 1 : 0.8);
  const snap = useSharedValue(reduced ? 1 : 0);
  const burst = useSharedValue(reduced ? 1 : 0);
  const pulse = useSharedValue(1);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const play = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  function show() {
    if (shown.current) return;
    shown.current = true;
    void claimInvitation(rideId).catch(error => console.warn('Saving game invitation failed', error));
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (reduced) return;
    const ease = Easing.out(Easing.cubic);
    scale.set(withSequence(
      withTiming(1.035, { duration: 210, easing: ease }),
      withTiming(1, { duration: 90 }),
    ));
    burst.set(withTiming(1, { duration: 660, easing: ease }));
    snap.set(withDelay(225, withTiming(1, { duration: 500, easing: Easing.out(Easing.back(1.3)) })));
    pulse.set(withDelay(780, withRepeat(withTiming(1.035, { duration: 310 }), 4, true)));
  }

  function close(start: boolean) {
    if (closing.current) return;
    closing.current = true;
    onClose(start);
  }

  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="none"
      onShow={show} onRequestClose={() => close(false)}>
      <View style={[ui.overlay, { paddingVertical: Math.max(16, top, bottom) }]}
        accessibilityViewIsModal onAccessibilityEscape={() => close(false)}>
        <Animated.View style={[ui.card, pop]}>
          <ScrollView bounces={false} style={ui.scroll} showsVerticalScrollIndicator={false}>
            <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <LinearGradient colors={theme.primaryGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={ui.banner}>
                {confetti.map((_, index) => <Sprinkle key={index} index={index} burst={burst} />)}
              </LinearGradient>
              <LogoPuzzle snap={snap} />
            </View>
            <View style={ui.content}>
              <View style={ui.badge}>
                <Ionicons name="checkmark-circle" size={17} color="#12874A" />
                <Text style={ui.badgeLabel}>Ride completed</Text>
              </View>
              <Text accessibilityRole="header" style={ui.title}>Time for a quick game!</Text>
              <Text style={ui.description}>Solve the 18-piece YellaRide logo puzzle.</Text>
              <Animated.View style={play}>
                <Pressable accessibilityRole="button" onPress={() => close(true)}
                  style={({ pressed }) => [ui.play, pressed && ui.pressed]}>
                  <Ionicons name="play" size={19} color={navy} />
                  <Text style={ui.playText}>Play now</Text>
                </Pressable>
              </Animated.View>
              <Pressable accessibilityRole="button" onPress={() => close(false)}
                style={({ pressed }) => [ui.skip, pressed && ui.pressed]}>
                <Text style={ui.skipText}>Skip</Text>
              </Pressable>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const ui = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  card: {
    width: '88%', flexShrink: 1, borderRadius: 28, backgroundColor: '#FFFFFF',
    boxShadow: '0px 14px 36px rgba(0,23,64,0.24)',
  },
  scroll: { borderRadius: 28, overflow: 'hidden' },
  banner: { height: 146, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  sprinkle: { position: 'absolute', width: 5, borderRadius: 3 },
  logo: { width: 124, height: 156, alignSelf: 'center', marginTop: -114, marginBottom: 14 },
  content: { paddingHorizontal: 22, paddingBottom: 10 },
  badge: {
    alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#E6F7EE', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
  },
  badgeLabel: { flexShrink: 1, color: '#107444', fontSize: 13, fontWeight: '700' },
  title: { color: navy, fontSize: 22, fontWeight: '700', textAlign: 'center', marginTop: 14 },
  description: { color: '#5F6B7A', fontSize: 15, textAlign: 'center', marginTop: 8, marginBottom: 22 },
  play: {
    minHeight: 54, padding: 12, borderRadius: 16, backgroundColor: '#FFC107',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  playText: { flexShrink: 1, color: navy, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  skip: { minHeight: 48, paddingVertical: 10, marginTop: 4, alignItems: 'center', justifyContent: 'center' },
  skipText: { color: '#5F6B7A', fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.75 },
});
