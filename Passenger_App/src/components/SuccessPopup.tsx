import { useAppTheme } from '../theme/ThemeProvider';
import { themedStyles } from '../theme/runtime';
import { useRef } from 'react';
import {
  AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet,
  Text, View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue,
  withDelay, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import { colors, radius } from '../theme/colors';

type Props = {
  title: string;
  message: string;
  buttonText: string;
  onClose: () => void;
};

const Check = Animated.createAnimatedComponent(Path);
const dots = [
  [-89, -8, 5], [-67, -30, 7], [-55, 17, 5],
  [-78, 29, 4], [57, -25, 5], [80, -14, 6],
  [62, 14, 7], [91, 26, 4],
] as const;

function Dot({ dot, burst }: { dot: typeof dots[number]; burst: SharedValue<number> }) {
  const [x, y, size] = dot;
  const color = size === 5 ? colors.primaryDisabled : colors.primarySoft;
  const movement = useAnimatedStyle(() => ({
    transform: [
      { translateX: x * burst.value }, { translateY: y * burst.value },
      { scale: burst.value },
    ],
  }));
  return <Animated.View style={[styles().dot, { width: size, height: size, backgroundColor: color }, movement]} />;
}

// Mount once per confirmed action. Unmounting resets all entrance animations.
export default function SuccessPopup({ title, message, buttonText, onClose }: Props) {
  useAppTheme();
  const { bottom, top } = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const start = reduced ? 1 : 0;
  const fade = useSharedValue(start);
  const draw = useSharedValue(start);
  const burst = useSharedValue(start);
  const shown = useRef(false);
  const announcement = title + '. ' + message;

  const panel = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ scale: 0.85 + 0.15 * fade.value }],
  }));
  const stroke = useAnimatedProps(() => ({ strokeDashoffset: 48 * (1 - draw.value) }));

  function show() {
    if (shown.current) return;
    shown.current = true;
    AccessibilityInfo.announceForAccessibility(announcement);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (reduced) return;
    fade.set(withTiming(1, { duration: 250, easing: Easing.out(Easing.cubic) }));
    draw.set(withDelay(100, withTiming(1, { duration: 400 })));
    burst.set(withDelay(180, withTiming(1, { duration: 460, easing: Easing.out(Easing.cubic) })));
  }

  return (
    <Modal transparent animationType="none" statusBarTranslucent navigationBarTranslucent
      onShow={show} onRequestClose={onClose}>
      <View style={[styles().root, { paddingVertical: Math.max(top, bottom, 16) }]}
        accessibilityViewIsModal onAccessibilityEscape={onClose}>
        <Animated.View style={[styles().panel, panel]}>
          <ScrollView bounces={false} contentContainerStyle={styles().content}>
            <View style={styles().art} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Svg width={232} height={104} style={styles().glow}>
                <Defs>
                  <RadialGradient id="pink">
                    <Stop offset="0" stopColor={colors.primaryDisabled} stopOpacity={0.54} />
                    <Stop offset="1" stopColor={colors.primaryDisabled} stopOpacity={0} />
                  </RadialGradient>
                  <RadialGradient id="blue">
                    <Stop offset="0" stopColor={colors.primarySoft} stopOpacity={0.55} />
                    <Stop offset="1" stopColor={colors.primarySoft} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Ellipse cx={73} cy={51} rx={72} ry={50} fill="url(#pink)" />
                <Ellipse cx={159} cy={53} rx={72} ry={50} fill="url(#blue)" />
              </Svg>
              {dots.map(dot => <Dot key={dot[0]} dot={dot} burst={burst} />)}
              <View style={styles().circle}>
                <Svg width={48} height={48}>
                  <Check d="M9 25 L19 35 L39 13" fill="none" stroke="#12874A" strokeWidth={4.5}
                    strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[48, 48]} animatedProps={stroke} />
                </Svg>
              </View>
            </View>
            <View accessible accessibilityLabel={announcement}>
              <Text style={styles().title}>{title}</Text>
              <Text style={styles().message}>{message}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose}
              style={({ pressed }) => [styles().button, pressed && styles().pressed]}>
              <Text style={styles().buttonText}>{buttonText}</Text>
            </Pressable>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  panel: {
    width: '85%', backgroundColor: '#FFFFFF', borderRadius: 24, flexShrink: 1,
    shadowColor: '#0B1F3A', shadowOpacity: 0.18, shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 }, elevation: 10,
  },
  content: { padding: 24 },
  art: { alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  glow: { position: 'absolute' },
  dot: { position: 'absolute', borderRadius: 8 },
  circle: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#E6F7EE', alignItems: 'center', justifyContent: 'center' },
  title: { textAlign: 'center', fontSize: 22, fontWeight: '700', color: '#0B1F3A' },
  message: { textAlign: 'center', fontSize: 15, marginTop: 8, color: '#5F6B7A' },
  button: { marginTop: 24, minHeight: 50, paddingVertical: 10, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: colors.primary, borderRadius: radius.button },
  pressed: { opacity: 0.85 },
  buttonText: { fontSize: 16, fontWeight: '700', textAlign: 'center', color: '#FFFFFF' },
}));
