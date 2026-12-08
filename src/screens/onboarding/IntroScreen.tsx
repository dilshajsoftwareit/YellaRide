import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, StatusBar, StyleSheet, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Intro'>;
type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

const { width: W } = Dimensions.get('window');

// Fixed colours for the small white cards, so they read well in light and dark theme
const CARD_INK = '#0B1B3F';
const CARD_MUTED = '#5B6B8C';
const CARD_TINT = '#EAF1FF';

type Card =
  | { kind: 'info'; icon: Icon; label: string; sub: string }
  | { kind: 'icons'; items: Icon[] }
  | { kind: 'pills'; items: string[] };

type Slide = { id: string; icon: Icon; title: string; text: string; card: Card };

const slides: Slide[] = [
  {
    id: 'safe',
    icon: 'shield-check',
    title: 'Ride safe, always',
    text: 'Share your live trip with family, ride with verified drivers, and reach SOS in one tap.',
    card: { kind: 'info', icon: 'share-variant', label: 'Live trip shared', sub: 'Family can track you' },
  },
  {
    id: 'fair',
    icon: 'currency-inr',
    title: 'Fair fares, no surprises',
    text: 'See the full price before you book. No hidden charges and no bargaining.',
    card: { kind: 'info', icon: 'tag-outline', label: '₹120 fixed fare', sub: 'Shown before you book' },
  },
  {
    id: 'all',
    icon: 'rickshaw',
    title: 'One app, every trip',
    text: 'Bike, auto, cab or parcel. Book everything you need in one place.',
    card: { kind: 'icons', items: ['motorbike', 'taxi', 'package-variant-closed'] },
  },
  {
    id: 'local',
    icon: 'translate',
    title: 'Support in your language',
    text: 'Book and get help in English, Telugu or Hindi, from people who know your city.',
    card: { kind: 'pills', items: ['English', 'తెలుగు', 'हिन्दी'] },
  },
];

function SlideCard({ card }: { card: Card }) {
  if (card.kind === 'info') {
    return (
      <View style={styles().card}>
        <View style={styles().cardIcon}>
          <MaterialCommunityIcons name={card.icon} size={20} color={colors.power} />
        </View>
        <View>
          <Text style={styles().cardLabel}>{card.label}</Text>
          <Text style={styles().cardSub}>{card.sub}</Text>
        </View>
      </View>
    );
  }
  if (card.kind === 'icons') {
    return (
      <View style={styles().card}>
        {card.items.map((name) => (
          <View key={name} style={[styles().cardIcon, { marginHorizontal: 4 }]}>
            <MaterialCommunityIcons name={name} size={22} color={colors.power} />
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={styles().card}>
      {card.items.map((label) => (
        <View key={label} style={styles().pill}>
          <Text translate={false} style={styles().pillText}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

export default function IntroScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const scrollX = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const listRef = useRef<any>(null);
  const [index, setIndex] = useState(0);
  const isLast = index === slides.length - 1;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 2200, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 2200, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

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

  const renderSlide = ({ item, index: i }: { item: Slide; index: number }) => {
    const range = [(i - 1) * W, i * W, (i + 1) * W];
    const scale = scrollX.interpolate({ inputRange: range, outputRange: [0.7, 1, 0.7], extrapolate: 'clamp' });
    const opacity = scrollX.interpolate({ inputRange: range, outputRange: [0, 1, 0], extrapolate: 'clamp' });
    const shift = scrollX.interpolate({ inputRange: range, outputRange: [W * 0.2, 0, -W * 0.2], extrapolate: 'clamp' });
    const ring1 = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] });
    const ring2 = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
    const bob = pulse.interpolate({ inputRange: [0, 1], outputRange: [-4, 4] });

    return (
      <View style={styles().page}>
        <Animated.View style={[styles().art, { opacity, transform: [{ scale }] }]}>
          <Animated.View style={[styles().ringOuter, { transform: [{ scale: ring2 }] }]} />
          <Animated.View style={[styles().ringInner, { transform: [{ scale: ring1 }] }]} />
          <View style={styles().circle}>
            <MaterialCommunityIcons name={item.icon} size={84} color={colors.power} />
          </View>
          <Animated.View style={[styles().cardWrap, { transform: [{ translateY: bob }] }]}>
            <SlideCard card={item.card} />
          </Animated.View>
        </Animated.View>

        <Animated.View style={[styles().textBox, { opacity, transform: [{ translateX: shift }] }]}>
          <Text style={styles().title}>{item.title}</Text>
          <Text style={styles().text}>{item.text}</Text>
        </Animated.View>
      </View>
    );
  };

  return (
    <View style={styles().container}>
      <StatusBar barStyle="light-content" />

      <View style={[styles().topBar, { paddingTop: insets.top + 16 }]}>
        <Text style={styles().brand}>YellaRide</Text>
        {!isLast ? (
          <Pressable onPress={finish} hitSlop={12}>
            <Text style={styles().skipText}>Skip</Text>
          </Pressable>
        ) : null}
      </View>

      <Animated.FlatList
        ref={listRef}
        data={slides}
        keyExtractor={(it) => it.id}
        renderItem={renderSlide}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / W))}
        style={styles().list}
      />

      <View style={[styles().footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles().dots}>
          {slides.map((sl, i) => (
            <View key={sl.id} style={[styles().dot, i === index && styles().dotActive]} />
          ))}
        </View>
        <Pressable style={styles().button} onPress={next}>
          <Text style={styles().buttonText}>{isLast ? 'Get Started' : 'Next'}</Text>
          <Ionicons name="arrow-forward" size={20} color={colors.power} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.power },

  topBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  brand: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', letterSpacing: 0.3 },
  skipText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600', opacity: 0.85 },

  list: { flex: 1 },
  page: { width: W, flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },

  art: { width: 300, height: 300, alignItems: 'center', justifyContent: 'center', marginBottom: 32 },
  ringOuter: {
    position: 'absolute', width: 300, height: 300, borderRadius: 150,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.16)',
  },
  ringInner: {
    position: 'absolute', width: 232, height: 232, borderRadius: 116,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.28)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  circle: {
    width: 164, height: 164, borderRadius: 82, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
    elevation: 8, shadowColor: '#000000', shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 8 },
  },

  cardWrap: { position: 'absolute', bottom: 22, alignItems: 'center' },
  card: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 14,
    elevation: 10, shadowColor: '#000000', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 6 },
  },
  cardIcon: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: CARD_TINT,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  cardLabel: { fontSize: 15, fontWeight: '700', color: CARD_INK },
  cardSub: { fontSize: 12, color: CARD_MUTED, marginTop: 1 },
  pill: {
    backgroundColor: CARD_TINT, borderRadius: 14, paddingVertical: 7, paddingHorizontal: 12, marginHorizontal: 3,
  },
  pillText: { fontSize: 15, fontWeight: '700', color: colors.power },

  textBox: { alignItems: 'center' },
  title: { fontSize: 30, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  text: {
    marginTop: 12, fontSize: 16, lineHeight: 24, textAlign: 'center',
    color: 'rgba(255,255,255,0.82)',
  },

  footer: { paddingHorizontal: spacing.lg },
  dots: { flexDirection: 'row', justifyContent: 'center', marginBottom: spacing.lg },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.35)', marginHorizontal: 4 },
  dotActive: { width: 28, backgroundColor: '#FFFFFF' },
  button: {
    backgroundColor: '#FFFFFF', borderRadius: radius.button, paddingVertical: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  buttonText: { color: colors.power, fontSize: 17, fontWeight: '700' },
}));