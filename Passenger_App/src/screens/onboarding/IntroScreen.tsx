import { LinearGradient } from 'expo-linear-gradient';
import { themedStyles } from '../../theme/runtime';
import { colors } from '../../theme/colors';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ComponentProps, ElementRef } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import YellaRideLogo from '../../components/brand/YellaRideLogo';
import IntroScene, { type SceneName } from '../../components/onboarding/IntroScene';

type Props = NativeStackScreenProps<RootStackParamList, 'Intro'>;
type Slide = {
  id: SceneName;
  features: [ComponentProps<typeof MaterialCommunityIcons>['name'], string][];
  title: string;
  text: string;
};

const slides: Slide[] = [
  {
    id: 'safe',
    features: [['check-decagram-outline', 'Verified drivers'], ['shield-check-outline', 'Safety features'], ['headset', 'Ride support']],
    title: 'Safe and Reliable Rides',
    text: 'Verified drivers, safety features and real-time support for a worry-free journey.',
  },
  {
    id: 'fair',
    features: [['tag-outline', 'Upfront fares'], ['receipt-outline', 'Fare details'], ['cash-check', 'No hidden fees']],
    title: 'Transparent Fares',
    text: 'Know the fare upfront with a clear breakdown and no hidden charges.',
  },
  {
    id: 'tracking',
    features: [['cellphone-check', 'Easy booking'], ['map-marker-path', 'Live tracking'], ['car-outline', 'Ride options']],
    title: 'Easy Booking & Live Tracking',
    text: 'Book a bike, auto, cab or parcel in seconds and track your driver live, from pickup to drop.',
  },
  {
    id: 'language',
    features: [['translate', 'English'], ['translate', 'Telugu'], ['translate', 'Hindi']],
    title: 'Support in Your Language',
    text: 'Book and get help in English, Telugu or Hindi, from people who know your city.',
  },
];

export default function IntroScreen({ navigation }: Props) {
  const sky = '#FFFFFF';
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const pager = useRef<ElementRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  const scrollX = useMemo(() => new Animated.Value(0), []);
  const [motion, setMotion] = useState(false);
  const last = index === slides.length - 1;
  const [cardHeights, setCardHeights] = useState<Record<string, number>>({});
  const overlap = 20;
  const actions = 20 + 8 + 16 + 56 + 16 + insets.bottom;
  const maxHero = Math.round(height * 0.58);
  const minHero = Math.min(maxHero, Math.round(width * 1.05));

  useEffect(() => {
    let active = true;
    const update = (reduced: boolean) => { if (active) setMotion(!reduced); };
    AccessibilityInfo.isReduceMotionEnabled().then(update).catch(() => update(true));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', update);
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    // A rider who closes the app midway should go to login on the next launch.
    void AsyncStorage.setItem('onboardingDone', 'true').catch(error =>
      console.warn('Could not remember intro', error)
    );
  }, []);

  const finish = () => {
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  const next = () => {
    if (last) return finish();
    pager.current?.scrollTo({ x: (index + 1) * width, animated: motion });
    if (!motion) setIndex(index + 1);
  };

  return (
    <View style={[styles().root, { paddingBottom: insets.bottom }]}>
      <StatusBar barStyle="dark-content" />
      <Animated.ScrollView
        key={width}
        ref={pager}
        // Mount every local image immediately, including offscreen slides.
        removeClippedSubviews={false}
        horizontal
        pagingEnabled
        bounces={false}
        contentOffset={{ x: index * width, y: 0 }}
        onLayout={() => scrollX.setValue(index * width)}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
        onMomentumScrollEnd={e => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {slides.map(({ id, title, text, features }, i) => {
          const inputRange = [(i - 1) * width, i * width, (i + 1) * width];
          const key = id + ':' + width + ':' + fontScale;
          const available = height - actions - (cardHeights[key] ?? 190) + overlap;
          // The other photos have foreground details higher up, directly beneath the header.
          const safeCrop = id === 'safe' ? minHero : Math.min(width * 1.2, maxHero + 56);
          const hero = Math.max(safeCrop, Math.min(maxHero, available));
          const opacity = scrollX.interpolate({ inputRange, outputRange: [0.3, 1, 0.3], extrapolate: 'clamp' });
          const shift = scrollX.interpolate({ inputRange, outputRange: [-width * 0.12, 0, width * 0.12], extrapolate: 'clamp' });
          return (
            <View key={id} style={{ width, backgroundColor: sky }}
              accessibilityElementsHidden={index !== i} importantForAccessibility={index === i ? 'auto' : 'no-hide-descendants'}>
              <ScrollView nestedScrollEnabled
                contentContainerStyle={styles().page} contentInsetAdjustmentBehavior="never">
                <IntroScene name={id} width={width} height={hero} sky={sky}
                  active={i === index} motion={motion} shift={shift} />
                <LinearGradient pointerEvents="none" colors={['#FFFFFFF5', '#FFFFFFBF', '#FFFFFF00']}
                  style={{ position: 'absolute', top: 0, width, height: insets.top + (hero < width * 1.12 ? 54 : 92) }} />
                <View pointerEvents="box-none" style={[styles().header, { top: insets.top }]}>
                  <YellaRideLogo onLightBackground />
                  <Pressable accessibilityRole="button" style={styles().skip} onPress={finish}>
                    <Text style={styles().skipText}>Skip</Text>
                  </Pressable>
                </View>
                <View style={[styles().card, { marginTop: -overlap }]}>
                  <Animated.View style={{ opacity: motion ? opacity : 1 }}
                    onLayout={event => {
                      const measured = Math.ceil(event.nativeEvent.layout.height) + 24;
                      setCardHeights(old => old[key] === measured ? old : { ...old, [key]: measured });
                    }}>
                    <Text accessibilityRole="header" style={styles().title} textBreakStrategy="balanced">{title}</Text>
                    <Text style={styles().body} textBreakStrategy="balanced" adjustsFontSizeToFit numberOfLines={3}>{text}</Text>
                    <View style={styles().features}>
                      {features.map(([icon, label]) => (
                        <View key={label} style={styles().feature}>
                          <View style={styles().circle}>
                            <MaterialCommunityIcons accessible={false} name={icon} size={24} color={colors.primary} />
                          </View>
                          <Text style={styles().featureLabel}>{label}</Text>
                        </View>
                      ))}
                    </View>
                  </Animated.View>
                  <View style={{ paddingBottom: 16 }}>
                    <View style={styles().dots} accessible
                      accessibilityLabel={`Page ${i + 1} of ${slides.length}`}>
                      {slides.map((slide, dot) => <View key={slide.id} style={[styles().dot, dot === i && styles().active]} />)}
                    </View>
                    <Pressable accessibilityRole="button" onPress={next}
                      style={styles().button}>
                      <Text maxFontSizeMultiplier={1.4} style={styles().label}>
                        {i === slides.length - 1 ? 'Get Started' : 'Next'}
                      </Text>
                      <Ionicons name="arrow-forward" size={22} color="#FFFFFF" />
                    </Pressable>
                  </View>
                </View>
              </ScrollView>
            </View>
          );
        })}
      </Animated.ScrollView>
      <LinearGradient pointerEvents="none" colors={['#FFFFFF', '#FFFFFFEB', '#FFFFFF00']}
        locations={[0, 0.72, 1]} style={{ position: 'absolute', top: 0, width, height: insets.top + 8 }} />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    position: 'absolute', left: 20, right: 20, minHeight: 48,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  skip: { minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'flex-end' },
  skipText: { color: colors.primary, fontSize: 16, fontWeight: '700' },
  page: { flexGrow: 1 },
  card: {
    flexGrow: 1, justifyContent: 'space-between', paddingTop: 24, paddingHorizontal: 24,
    backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28,
  },
  title: { fontSize: 24, fontWeight: '700', color: '#0B1D3A', textAlign: 'center' },
  body: { marginTop: 8, fontSize: 15, lineHeight: 21, color: '#5B6578', textAlign: 'center' },
  features: { flexDirection: 'row', marginTop: 20, gap: 4 },
  feature: { flex: 1, alignItems: 'center', gap: 6 },
  circle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' },
  featureLabel: { fontSize: 12, fontWeight: '500', color: '#0B1D3A', textAlign: 'center' },
  dots: { marginTop: 20, marginBottom: 16, flexDirection: 'row', gap: 8, justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#D2DCEB' },
  active: { width: 28, backgroundColor: colors.primary },
  button: {
    height: 56, borderRadius: 16, backgroundColor: colors.primary, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  label: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
}));
