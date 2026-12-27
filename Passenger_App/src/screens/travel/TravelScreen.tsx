import { tabBarSpace } from '../../navigation/ScreenWrapper';
import { usePageStyle } from '../../theme/AppBackground';
import { useAppTheme } from '../../theme/ThemeProvider';
import {
  localizedAlert,
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';

import { View, StyleSheet, ScrollView, Image, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useIntercityTrip } from '../../context/IntercityTripContext';
import { MOCK_INTERCITY_LOCATIONS } from '../../data/intercityLocations';
import { useLanguage } from '../../i18n/LanguageProvider';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

const DARK_PAGE = '#0E121B';
const pageBg = () => (colors.scheme === 'dark' ? DARK_PAGE : colors.wash);

const GAP = 12;
const INTERCITY_HEIGHT = 190;

const INTERCITY_ART = require('../../../assets/travel/travel-intercity.webp');

const MODES = [
  {
    id: 'bus', label: 'Bus', sub: 'Travel comfortably',
    icon: 'bus' as const, iconBg: '#1456E8',
    image: require('../../../assets/travel/travel-card-bus.webp'),
  },
  {
    id: 'train', label: 'Train', sub: 'Book your train tickets',
    icon: 'train' as const, iconBg: '#F26A1B',
    image: require('../../../assets/travel/travel-card-train.webp'),
  },
  {
    id: 'flight', label: 'Flight', sub: 'Fly to your dream destination',
    icon: 'airplane' as const, iconBg: '#6D3FE0',
    image: require('../../../assets/travel/travel-card-flight.webp'),
  },
  {
    id: 'hotel', label: 'Hotel', sub: 'Find the best stays',
    icon: 'bed' as const, iconBg: '#18A058',
    image: require('../../../assets/travel/travel-card-hotel.webp'),
  },
];

const routes = ['vijayawada', 'rajahmundry', 'kakinada', 'araku-valley'].map(id =>
  MOCK_INTERCITY_LOCATIONS.find(city => city.id === id)!
);
const routeIcons = ['business-outline', 'boat-outline', 'water-outline', 'trail-sign-outline'] as const;

export default function TravelScreen() {
  const pageStyle = usePageStyle();
  const { profileTheme: theme } = useAppTheme();
  const shade = theme.bannerEnd;
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const { language, t } = useLanguage();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { updateTrip } = useIntercityTrip();
  const { width, fontScale } = useWindowDimensions();
  const innerWidth = width - spacing.md * 2;
  const singleColumn = innerWidth / fontScale < 255;
  const cardWidth = singleColumn ? innerWidth : (innerWidth - GAP) / 2;
  const imageHeight = Math.round(cardWidth / 1.86);
  const entrance = (order: number) => reduced ? undefined : FadeInDown.duration(300).delay(order * 65);
  const pressedStyle = (pressed: boolean) => pressed && !reduced && styles().pressed;
  const subtitle = 'Shared seat or full cab, city to city';
  const translatedSubtitle = t(subtitle);

  // Share the tallest natural caption height, including translated or scaled text.
  const layoutKey = [cardWidth, fontScale, language].join('-');
  const [caption, setCaption] = useState({ key: '', height: 0 });
  const measure = (height: number) => setCaption(current =>
    current.key === layoutKey && current.height >= height ? current : { key: layoutKey, height }
  );

  return (
    <ScrollView
      style={[styles().container, pageStyle, { marginTop: insets.top }]}
      contentContainerStyle={{ paddingBottom: spacing.lg + tabBarSpace + insets.bottom }}
      showsVerticalScrollIndicator={false}
    >
      {focused && <StatusBar style={colors.scheme === 'dark' ? 'light' : 'dark'} animated={false} />}
      <View style={styles().header}>
        <Ionicons name="location" size={30} color="#FFC21A" style={styles().pin} />
        <View style={styles().headerCopy}>
          <Text style={styles().heroTitle}>
            {language === 'en' ? <>Plan your <Text style={styles().heroTrip}>trip</Text></> : t('Plan your trip')}
          </Text>
          <Text style={styles().heroSub}>Intercity rides, buses, trains and more</Text>
        </View>
      </View>

      <View style={styles().body}>
        <Animated.View entering={entrance(0)}>
          <Pressable
            style={({ pressed }) => [styles().intercity, pressedStyle(pressed)]}
            onPress={() => navigation.navigate('Intercity')}
            accessibilityRole="button"
            accessibilityLabel="Intercity cab, book now"
          >
            {/* The source has old text in its left fifth. Clip it before blending. */}
            <LinearGradient pointerEvents="none" style={styles().artClip}
              colors={[theme.buttonFill, shade]} locations={[0.4, 0.6]}>
              <View style={{ width: innerWidth * 0.72, aspectRatio: 614 / 264 }}>
                <Image source={INTERCITY_ART} accessible={false} fadeDuration={0} style={styles().bannerArt} />
                <LinearGradient
                  colors={[theme.buttonFill, theme.buttonFill + '00', shade + '00', shade]}
                  locations={[0, 0.16, 0.86, 1]} style={StyleSheet.absoluteFill}
                />
              </View>
            </LinearGradient>
            <LinearGradient
              colors={[theme.bannerStart, shade, shade + 'B8', shade + '00']}
              locations={[0, 0.43, 0.54, 0.66]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles().bannerCopy}>
              <View style={styles().availablePill}>
                <View style={styles().availableDot} />
                <Text style={styles().availableText}>Available now</Text>
              </View>
              <Text style={styles().intercityTitle}>Intercity cab</Text>
              <Text style={styles().intercitySub} translate={false}>
                {translatedSubtitle === subtitle ? 'Shared seat or full cab,\ncity to city' : translatedSubtitle}
              </Text>
              <View style={styles().bookBtn}>
                <Text style={styles().bookText}>Book Now</Text>
                <Ionicons name="arrow-forward" size={16} color="#0F172A" />
              </View>
            </View>
          </Pressable>
        </Animated.View>

        <View style={styles().grid}>
          {MODES.map((m, i) => (
            <Animated.View entering={entrance(i + 1)} key={m.id} style={{ width: cardWidth }}>
              <Pressable
                style={({ pressed }) => [styles().card, { backgroundColor: theme.softAccent }, pressedStyle(pressed)]}
                onPress={() => localizedAlert(m.label, `${m.label} booking is coming soon.`)}
                accessibilityRole="button"
                accessibilityLabel={t(m.label) + ', ' + t('Coming soon')}
              >
                <View key={layoutKey} style={{ minHeight: caption.key === layoutKey ? caption.height : 0 }}>
                  <View style={styles().caption} onLayout={e => measure(Math.ceil(e.nativeEvent.layout.height))}>
                    <View style={styles().cardHeader}>
                      <View style={[styles().cardIcon, { backgroundColor: m.iconBg }]}>
                        <Ionicons name={m.icon} size={17} color="#FFFFFF" />
                      </View>
                      <Text style={styles().cardTitle}>{m.label}</Text>
                      <View style={styles().chevron}>
                        <Ionicons name="chevron-forward" size={15} color={colors.primary} />
                      </View>
                    </View>
                    <Text style={styles().cardSub}>{m.sub}</Text>
                    <Text style={styles().soon}>Coming soon</Text>
                  </View>
                </View>
                <Image source={m.image} accessible={false} fadeDuration={0} resizeMode="cover"
                  style={{ width: '100%', height: imageHeight }} />
              </Pressable>
            </Animated.View>
          ))}
        </View>
      </View>

      <Animated.View entering={entrance(5)}>
        <Text accessibilityRole="header" style={styles().section}>Popular routes from Visakhapatnam</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles().routes}>
          {routes.map((destination, i) => {
            const label = destination.id === 'araku-valley' ? 'Araku' : destination.name;
            return (
              <Pressable key={destination.id} accessibilityRole="button" accessibilityLabel={label}
                onPress={() => {
                  updateTrip({ destination });
                  navigation.navigate('Intercity');
                }}
                style={({ pressed }) => [styles().route, pressedStyle(pressed)]}>
                <View style={styles().routeIcon}>
                  <Ionicons name={routeIcons[i]} size={20} color={colors.power} />
                </View>
                <Text style={styles().destination} translate={false}>{label}</Text>
                <Ionicons name="arrow-forward" size={17} color={colors.power} />
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>
    </ScrollView>
  );
}

const shadow = {
  shadowColor: '#153B72', shadowOpacity: 0.11, shadowRadius: 8,
  shadowOffset: { width: 0, height: 3 }, elevation: 3,
};

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: pageBg() },
  header: { flexDirection: 'row', padding: spacing.md, paddingRight: 64, gap: 6 },
  pin: { marginTop: 5 },
  headerCopy: { flex: 1 },
  heroTitle: { fontSize: 30, fontWeight: '800', color: colors.ink },
  heroTrip: { fontStyle: 'italic', color: colors.power },
  heroSub: { fontSize: 14, color: colors.ink, marginTop: 5 },
  body: { paddingHorizontal: spacing.md },
  pressed: { transform: [{ scale: 0.975 }] },
  intercity: { minHeight: INTERCITY_HEIGHT, borderRadius: 22, backgroundColor: colors.primaryDisabled, overflow: 'hidden' },
  artClip: {
    position: 'absolute', right: 0, width: '57%', top: 0, bottom: 0, overflow: 'hidden',
    alignItems: 'flex-end', justifyContent: 'center', backgroundColor: colors.primaryDisabled,
  },
  bannerArt: { width: '100%', height: '100%' },
  bannerCopy: { width: '55%', minHeight: INTERCITY_HEIGHT, paddingLeft: 14, paddingVertical: 14,
    alignItems: 'flex-start', justifyContent: 'center', gap: 6 },
  availablePill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
    borderRadius: 16, paddingHorizontal: 10, paddingVertical: 4 },
  availableDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#12A150', marginRight: 6 },
  availableText: { flexShrink: 1, fontSize: 11.5, fontWeight: '700', color: '#087B40' },
  intercityTitle: { fontSize: 23, fontWeight: '800', color: '#FFFFFF' },
  intercitySub: { fontSize: 13, color: '#FFFFFF' },
  bookBtn: { flexDirection: 'row', alignItems: 'center', marginTop: 3,
    backgroundColor: '#FFC21A', borderRadius: 22, paddingHorizontal: 14, paddingVertical: 9 },
  bookText: { flexShrink: 1, fontSize: 15, fontWeight: '800', color: '#0F172A', marginRight: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, marginTop: GAP },
  card: { borderRadius: 20, overflow: 'hidden', boxShadow: '0 3px 8px rgba(21,59,114,0.11)' },
  caption: { paddingHorizontal: 10, paddingTop: 10, gap: 5 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: '#0F172A' },
  cardSub: { fontSize: 12, color: '#334155', minHeight: 30 },
  chevron: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  soon: { alignSelf: 'flex-start', color: '#334155', fontSize: 11, fontWeight: '700', backgroundColor: '#FFFFFF',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 14 },
  section: { marginHorizontal: spacing.md, marginTop: 22, fontSize: 19, fontWeight: '800', color: colors.ink },
  routes: { paddingHorizontal: spacing.md, paddingVertical: 12, gap: GAP },
  route: { ...shadow, flexDirection: 'row', alignItems: 'center', gap: 9, padding: 14,
    borderRadius: 20, backgroundColor: colors.surface },
  routeIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.powerLight,
    alignItems: 'center', justifyContent: 'center' },
  destination: { fontSize: 15, fontWeight: '700', color: colors.ink },
}));
