import { migrateSessionData } from '../../services/storageService';
import { LocalizedText as Text } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLastAccount } from '../../services/authStorage';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { colors } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import CitySkylineFooter from '../../components/brand/CitySkylineFooter';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

// Keep this screen visible for the same duration as the existing startup flow.
const SPLASH_MS = 7500;
const SKYLINE_HEIGHT = 122;

export default function SplashScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);

  const [badgeProgress] = useState(() => new Animated.Value(0));
  const [wordmarkOpacity] = useState(() => new Animated.Value(0));
  const [taglineOpacity] = useState(() => new Animated.Value(0));
  const [descriptionOpacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const timer = setTimeout(async () => {
      await migrateSessionData().catch(() => console.warn('Could not migrate local settings'));
      const user = await AsyncStorage.getItem('userPhone');
      const done = await AsyncStorage.getItem('onboardingDone');
      if (user) {
        const name = await AsyncStorage.getItem('userName');
        const email = await AsyncStorage.getItem('userEmail');
        navigation.replace(name && email ? 'Main' : 'ProfileSetup');
      }
      else {
        try {
          const lastAccount = await getLastAccount();
          navigation.replace(lastAccount ? 'WelcomeBack' : done === 'true' ? 'Login' : 'Language');
        } catch (error) {
          console.error('Restoring the saved account failed:', error);
          navigation.replace(done === 'true' ? 'Login' : 'Language');
        }
      }
    }, SPLASH_MS);
    return () => clearTimeout(timer);
  }, [navigation]);

  useEffect(() => {
    let active = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(enabled);
      })
      .catch((error: unknown) => {
        console.warn('Reading the reduce-motion preference failed:', error);
        if (active) setReduceMotion(false);
      });

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion === null) return;
    if (reduceMotion) {
      badgeProgress.setValue(1);
      wordmarkOpacity.setValue(1);
      taglineOpacity.setValue(1);
      descriptionOpacity.setValue(1);
      return;
    }

    const entrance = Animated.sequence([
      Animated.timing(badgeProgress, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.stagger(120, [
        Animated.timing(wordmarkOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
        Animated.timing(taglineOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
        Animated.timing(descriptionOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
      ]),
    ]);
    entrance.start();
    return () => {
      entrance.stop();
      badgeProgress.stopAnimation();
      wordmarkOpacity.stopAnimation();
      taglineOpacity.stopAnimation();
      descriptionOpacity.stopAnimation();
    };
  }, [badgeProgress, descriptionOpacity, reduceMotion, taglineOpacity, wordmarkOpacity]);

  const showSkyline = height >= 700;
  const skylineHeight = showSkyline ? Math.min(SKYLINE_HEIGHT, height * 0.19) : 0;
  const badgeAnimatedStyle = reduceMotion === false
    ? {
        opacity: badgeProgress,
        transform: [{
          scale: badgeProgress.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }),
        }],
      }
    : undefined;

  return (
    <View style={styles().container}>
      <LinearGradient
        colors={['#0A5BD8', '#0047B8']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={[
          styles().glow,
          {
            top: height * 0.22,
            width: Math.min(width * 0.9, 360),
            height: Math.min(width * 0.9, 360),
            marginLeft: -Math.min(width * 0.9, 360) / 2,
          },
        ]}
      >
        <View style={styles().glowRingOuter} />
        <View style={styles().glowRingMiddle} />
        <View style={styles().glowRingInner} />
      </View>

      <StatusBar barStyle="light-content" />

      <View
        style={[
          styles().content,
          {
            paddingTop: insets.top + 12,
            paddingBottom: insets.bottom + skylineHeight + 78,
            paddingHorizontal: Math.max(24, Math.min(32, width * 0.08)),
          },
        ]}
      >
        <View style={styles().brandBlock}>
          <Animated.View
            accessible
            accessibilityRole="image"
            accessibilityLabel="YellaRide"
            style={[styles().logoBadge, badgeAnimatedStyle]}
          >
            <View style={styles().badgeRing} />
            <Ionicons name="location-sharp" size={58} color={colors.accent} />
          </Animated.View>

          <Animated.View style={reduceMotion === false ? { opacity: wordmarkOpacity } : undefined}>
            <Text style={styles().wordmark} translate={false}>YellaRide</Text>
          </Animated.View>
          <Animated.View style={reduceMotion === false ? { opacity: taglineOpacity } : undefined}>
            <Text style={styles().tagline}>Safe rides. Fair fares.</Text>
          </Animated.View>
          <Animated.View style={reduceMotion === false ? { opacity: descriptionOpacity } : undefined}>
            <Text style={styles().description}>
              Getting you moving, one trip at a time.
            </Text>
          </Animated.View>
        </View>
      </View>

      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Loading"
        style={[styles().loader, { bottom: insets.bottom + skylineHeight + 20 }]}
      >
        {reduceMotion === true ? (
          <View style={styles().staticDots} importantForAccessibility="no-hide-descendants">
            <View style={styles().dot} />
            <View style={styles().dot} />
            <View style={styles().dot} />
          </View>
        ) : (
          <ActivityIndicator size="large" color={colors.white} />
        )}
      </View>

      {showSkyline ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles().cityLayer, { height: skylineHeight, bottom: insets.bottom }]}
        >
          <View style={styles().cityArtwork}>
            <CitySkylineFooter variant="splash" />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A5BD8', overflow: 'hidden' },
  glow: {
    position: 'absolute',
    left: '50%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowRingOuter: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    backgroundColor: 'rgba(255,255,255,0.025)',
  },
  glowRingMiddle: {
    position: 'absolute',
    width: '72%',
    height: '72%',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.075)',
  },
  glowRingInner: {
    position: 'absolute',
    width: '44%',
    height: '44%',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBlock: { alignItems: 'center', width: '100%' },
  logoBadge: {
    width: 104,
    height: 104,
    borderRadius: 30,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 17,
    shadowColor: '#002D74',
    shadowOpacity: 0.24,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  badgeRing: {
    position: 'absolute',
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 1.5,
    borderColor: 'rgba(255,193,7,0.24)',
  },
  wordmark: {
    color: colors.white,
    fontSize: 36,
    lineHeight: 44,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  tagline: {
    color: colors.white,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 7,
  },
  description: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 16,
    maxWidth: 300,
  },
  loader: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
  },
  staticDots: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white },
  cityLayer: { position: 'absolute', left: 0, right: 0 },
  cityArtwork: { flex: 1 },
}));
