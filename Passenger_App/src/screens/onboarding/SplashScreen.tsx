import { useAppTheme } from '../../theme/ThemeProvider';
import { themedStyles } from '../../theme/runtime';
import { colors } from '../../theme/colors';
import { useEffect, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Image, Pressable, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as NativeSplash from 'expo-splash-screen';
import Svg, { Circle, Path } from 'react-native-svg';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { restoreStartup } from '../../services/startup';

export type Startup = { ready: boolean; failed: boolean; retry: () => void };
type Props = NativeStackScreenProps<RootStackParamList, 'Splash'> & Startup;
const TIMEOUT = 12000;

export default function SplashScreen({ navigation, ready, failed, retry }: Props) {
  const { ready: themeReady } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [destination, setDestination] = useState<Awaited<ReturnType<typeof restoreStartup>>>();
  const [error, setError] = useState(false);
  const [laidOut, setLaidOut] = useState(false);
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [time] = useState(() => new Animated.Value(0));
  const showRetry = error || failed;

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => { if (active) setError(true); }, TIMEOUT);
    restoreStartup().then(result => { if (active) setDestination(result); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; clearTimeout(timer); };
  }, []);

  useEffect(() => {
    if (!laidOut || !ready || showRetry || !destination) return;
    if (destination.name === 'LiveTracking') navigation.replace('LiveTracking', destination.trip);
    else navigation.replace(destination.name);
  }, [destination, laidOut, navigation, ready, showRetry]);

  useEffect(() => {
    let active = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    AccessibilityInfo.isReduceMotionEnabled()
      .then(value => { if (active) setReduced(value); })
      .catch(() => { if (active) setReduced(true); });
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!laidOut || (reduced === null && !showRetry)) return;
    if (reduced || showRetry) {
      time.setValue(1);
      return;
    }
    const animation = Animated.timing(time, {
      toValue: 1, duration: 1900, easing: Easing.linear, useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [laidOut, reduced, showRetry, time]);

  const curve = (inputRange: number[], outputRange: number[]) =>
    time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  const fadeUp = (start: number) => ({
    opacity: curve([start, start + 0.17], [0, 1]),
    transform: [{ translateY: curve([start, start + 0.17], [9, 0]) }],
  });
  const sceneHeight = height * 0.35;
  const available = height - sceneHeight - insets.top;
  const size = Math.min(112, width * 0.31, available * 0.26);
  const ring = size * 1.52;
  const center = insets.top + Math.max(ring / 2, Math.min(available * 0.45, available - ring / 2 - 146));
  const compact = available < 410;
  const barWidth = Math.min(280, width * 0.67);
  const progress = showRetry ? 0 : ready && destination ? 1 : ready || destination ? 0.75 : 0.32;

  if (!themeReady && !showRetry) return null;
  return (
    <View style={styles().screen} onLayout={() => {
      if (!laidOut) {
        NativeSplash.hide();
        setLaidOut(true);
      }
    }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: curve([0, 0.22], [0, 1]) }]}>
        <LinearGradient colors={[colors.primarySoft, '#FFFFFF']} style={{ height: height - sceneHeight }} />
        <View style={[styles().scene, { height: sceneHeight }]}>
          <View style={{ width, height: Math.min(sceneHeight, width * 2 / 3) }}>
            <Image source={require('../../../assets/skyline.webp')} fadeDuration={0}
              style={styles().skyline} accessible={false} />
            <Animated.Image source={require('../../../assets/login/sedan.webp')} fadeDuration={0}
              accessible={false} style={[styles().car, { height: width * 0.235, transform: [
                { translateX: curve([0.53, 0.74, 0.9, 1], [width, width * 0.35, width * 0.06, 0]) },
                { translateY: curve([0.53, 0.74, 0.9, 1], [-width * 0.19, -width * 0.1, -width * 0.02, 0]) },
                { scale: curve([0.53, 1], [0.64, 1]) },
              ] }]} />
            <LinearGradient colors={['#FFFFFF', '#FFFFFF00']} style={styles().haze} />
          </View>
        </View>
      </Animated.View>

      <Animated.View style={[styles().logo, { top: center - size / 2, width: size, height: size,
        transform: [
          { translateY: curve([0, 0.23], [height / 2 - center, 0]) },
          { scale: curve([0, 0.23], [112 / size, 1]) },
        ] }]}>
        <Animated.View style={[styles().ripple, { width: ring, height: ring, borderRadius: ring / 2,
          opacity: curve([0.2, 0.29, 0.57], [0, 0.55, 0]),
          transform: [{ scale: curve([0.2, 0.57], [0.56, 1]) }],
        }]} />
        <View style={[styles().tile, { borderRadius: size * 30 / 112 }]}>
          <Animated.View style={{ transform: [{ translateY: curve([0, 0.08, 0.19, 0.23, 0.27], [0, -size * 0.23, 5, -2, 0]) }] }}>
            <Svg width={size} height={size} viewBox="0 0 112 112">
              <Path fill="#FFC107" d="M56 24C42 24 32 34 32 48C32 65 56 89 56 89S80 65 80 48C80 34 70 24 56 24Z" />
              <Circle cx="56" cy="48" r="10" fill="white" />
            </Svg>
          </Animated.View>
        </View>
      </Animated.View>

      <View style={[styles().copy, { top: center + ring / 2 + 4 }]}>
        <Animated.Text maxFontSizeMultiplier={1.1} style={[styles().title, fadeUp(0.27)]}>YellaRide</Animated.Text>
        <Animated.Text maxFontSizeMultiplier={1.15} style={[styles().tagline, fadeUp(0.34)]}>Safe rides. Fair fares.</Animated.Text>
        <Animated.Text maxFontSizeMultiplier={1.15} style={[styles().description, { marginTop: compact ? 5 : 12 }, fadeUp(0.41)]}>
          Getting you moving, one trip at a time.
        </Animated.Text>
      </View>

      <LinearGradient colors={['#FFFFFF00', '#FFFFFF', '#FFFFFF']} locations={[0, 0.56, 1]}
        style={[styles().footer, { paddingBottom: insets.bottom + 14 }]}>
        {showRetry ? (
          <View style={styles().failure}>
            <Text accessibilityRole="alert" style={styles().message}>Could not start YellaRide.</Text>
            <Pressable accessibilityRole="button" onPress={retry} style={styles().retry}>
              <Text style={styles().retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <View accessibilityRole="progressbar" accessibilityLabel="Starting YellaRide"
            style={[styles().track, { width: barWidth }]}>
            <Animated.View style={[styles().fill, { transform: [{
              translateX: reduced === false && progress < 1
                ? curve([0, 1], [-barWidth * (1 - progress), -barWidth * (0.84 - progress)])
                : -barWidth * (1 - progress),
            }] }]} />
          </View>
        )}
      </LinearGradient>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.primarySoft, alignItems: 'center' },
  scene: { backgroundColor: 'white', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  skyline: { width: '100%', height: '100%' },
  car: { position: 'absolute', width: '47%', left: '8%', bottom: '14%' },
  haze: { position: 'absolute', width: '100%', height: '28%', top: 0 },
  logo: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ripple: { position: 'absolute', borderWidth: 2, borderColor: colors.primaryDisabled },
  tile: { backgroundColor: 'white', boxShadow: '0 6px 28px 4px rgba(255,193,7,0.26)' },
  copy: { position: 'absolute', width: '100%', alignItems: 'center', paddingHorizontal: 14 },
  title: { fontSize: 40, fontWeight: '900', color: '#0B1F3A' },
  tagline: { marginTop: 5, fontSize: 18, fontWeight: '600', color: colors.primary },
  description: { color: '#596879', fontSize: 14, textAlign: 'center' },
  footer: { position: 'absolute', bottom: 0, width: '100%', alignItems: 'center', paddingTop: 42 },
  track: { height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.primarySoft },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.primary },
  failure: { alignItems: 'center', gap: 8, backgroundColor: 'white', borderRadius: 18, padding: 12 },
  message: { color: '#0B1F3A', fontSize: 15 },
  retry: { backgroundColor: colors.primary, paddingHorizontal: 32, minHeight: 44, borderRadius: 22, justifyContent: 'center' },
  retryText: { color: 'white', fontSize: 16, fontWeight: '700' },
}));
