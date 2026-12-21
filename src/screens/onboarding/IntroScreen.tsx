import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useMemo, useRef, useState } from 'react';
import { Animated, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ComponentType } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import YellaRideLogo from '../../components/brand/YellaRideLogo';
import CitySkylineFooter from '../../components/brand/CitySkylineFooter';
import SafetyRideIllustration from '../../components/onboarding/illustrations/SafetyRideIllustration';
import TransparentFareIllustration from '../../components/onboarding/illustrations/TransparentFareIllustration';
import LiveTrackingIllustration from '../../components/onboarding/illustrations/LiveTrackingIllustration';
import LanguageSupportIllustration from '../../components/onboarding/illustrations/LanguageSupportIllustration';

type Props = NativeStackScreenProps<RootStackParamList, 'Intro'>;
type Slide = {
  id: string;
  title: string;
  text: string;
  illustration: ComponentType;
};

const slides: Slide[] = [
  {
    id: 'safe',
    title: 'Safe and Reliable\nRides',
    text: 'Verified drivers, safety features and real-time support for a worry-free journey.',
    illustration: SafetyRideIllustration,
  },
  {
    id: 'fair',
    title: 'Transparent\nFares',
    text: 'Know the fare upfront with a clear breakdown and no hidden charges.',
    illustration: TransparentFareIllustration,
  },
  {
    id: 'tracking',
    title: 'Easy Booking &\nReal-Time Tracking',
    text: 'Book a bike, auto, cab or parcel in seconds and track your driver live, from pickup to drop.',
    illustration: LiveTrackingIllustration,
  },
  {
    id: 'language',
    title: 'Support in your\nlanguage',
    text: 'Book and get help in English, Telugu or Hindi, from people who know your city.',
    illustration: LanguageSupportIllustration,
  },
];

export default function IntroScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const scrollX = useMemo(() => new Animated.Value(0), []);
  const listRef = useRef<any>(null);
  const [index, setIndex] = useState(0);
  const isLast = index === slides.length - 1;
  const heroHeight = Math.min(380, Math.max(220, height * 0.43));

  const finish = async () => {
    await AsyncStorage.setItem('onboardingDone', 'true');
    navigation.replace('Login');
  };

  const next = () => {
    if (isLast) {
      void finish();
      return;
    }
    listRef.current?.scrollToIndex({ index: index + 1, animated: true });
  };

  const renderSlide = ({ item, index: slideIndex }: { item: Slide; index: number }) => {
    const inputRange = [(slideIndex - 1) * width, slideIndex * width, (slideIndex + 1) * width];
    const opacity = scrollX.interpolate({
      inputRange,
      outputRange: [0, 1, 0],
      extrapolate: 'clamp',
    });
    const slideOffset = scrollX.interpolate({
      inputRange,
      outputRange: [width * 0.14, 0, -width * 0.14],
      extrapolate: 'clamp',
    });
    const Illustration = item.illustration;

    return (
      <View style={[styles().page, { width }]}>
        <Animated.View
          style={[
            styles().hero,
            { height: heroHeight, opacity, transform: [{ translateY: slideOffset }] },
          ]}
        >
          <Illustration />
        </Animated.View>
        <Animated.View style={[styles().copy, { opacity, transform: [{ translateX: slideOffset }] }]}>
          <Text style={styles().title}>{item.title}</Text>
          <Text style={styles().body}>{item.text}</Text>
        </Animated.View>
      </View>
    );
  };

  return (
    <LinearGradient colors={['#F3F7FF', '#FFFFFF']} style={styles().container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles().cityLayer} pointerEvents="none">
        <CitySkylineFooter />
      </View>

      <View style={[styles().topBar, { paddingTop: insets.top + spacing.sm }]}>
        <YellaRideLogo />
        {!isLast ? (
          <Pressable
            style={styles().skipButton}
            onPress={() => { void finish(); }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Skip onboarding"
          >
            <Text style={styles().skipText}>Skip</Text>
          </Pressable>
        ) : null}
      </View>

      <Animated.FlatList
        ref={listRef}
        data={slides}
        keyExtractor={(slide) => slide.id}
        renderItem={renderSlide}
        getItemLayout={(_, itemIndex) => ({
          length: width,
          offset: width * itemIndex,
          index: itemIndex,
        })}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: true },
        )}
        onMomentumScrollEnd={(event) => setIndex(Math.round(event.nativeEvent.contentOffset.x / width))}
        style={styles().list}
      />

      <View style={[styles().footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <View style={styles().dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {slides.map((slide, dotIndex) => {
            const inputRange = [(dotIndex - 1) * width, dotIndex * width, (dotIndex + 1) * width];
            const activeOpacity = scrollX.interpolate({
              inputRange,
              outputRange: [0, 1, 0],
              extrapolate: 'clamp',
            });
            return (
              <View key={slide.id} style={styles().dot}>
                <Animated.View style={[styles().activeDot, { opacity: activeOpacity }]} />
              </View>
            );
          })}
        </View>
        <Pressable
          style={styles().buttonPressable}
          onPress={next}
          accessibilityRole="button"
          accessibilityLabel={isLast ? 'Get Started' : 'Next onboarding slide'}
        >
          <LinearGradient
            colors={isLast ? ['#FFC107', '#FFC107'] : ['#0A5BD8', '#0047B8']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles().button}
          >
            <Text style={[styles().buttonText, isLast && styles().buttonTextLast]}>
              {isLast ? 'Get Started' : 'Next'}
            </Text>
            <Ionicons
              name="arrow-forward"
              size={21}
              color={isLast ? '#0F1A3A' : '#FFFFFF'}
            />
          </LinearGradient>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
  },
  skipButton: { minWidth: 48, minHeight: 40, alignItems: 'flex-end', justifyContent: 'center' },
  skipText: { color: '#0050C8', fontSize: 16, fontWeight: '700' },
  list: { flex: 1 },
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  hero: { width: '100%', maxWidth: 480, alignItems: 'center', justifyContent: 'center' },
  copy: { width: '100%', maxWidth: 500, alignItems: 'center', paddingHorizontal: spacing.xs },
  title: { color: '#0F1A3A', fontSize: 29, lineHeight: 35, fontWeight: '800', textAlign: 'center' },
  body: {
    maxWidth: 470,
    color: '#53627A',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  footer: { paddingHorizontal: spacing.lg },
  cityLayer: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 112, opacity: 0.72 },
  dots: { flexDirection: 'row', justifyContent: 'center', marginBottom: spacing.lg, gap: spacing.sm },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#C8D1DF', overflow: 'hidden' },
  activeDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 5,
    backgroundColor: '#0050C8',
  },
  buttonPressable: { borderRadius: radius.largeButton, overflow: 'hidden' },
  button: {
    height: 56,
    borderRadius: radius.largeButton,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  buttonTextLast: { color: '#0F1A3A' },
}));
