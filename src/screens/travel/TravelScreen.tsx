import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { View, StyleSheet, ScrollView, Image, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

const PAGE_BG = '#F5F8FE';
const DARK_PAGE = '#0E121B';
const pageBg = () => (colors.scheme === 'dark' ? DARK_PAGE : PAGE_BG);
const HERO_BG = '#0B58E6';
const INTERCITY_BG = '#2169E8';
const GAP = 12;
const INTERCITY_HEIGHT = 150;

const LANDMARKS = require('../../../assets/travel/travel-landmarks.webp');
const INTERCITY_ART = require('../../../assets/travel/travel-intercity.webp');

const MODES = [
  {
    id: 'bus', label: 'Bus', sub: 'Travel comfortably',
    icon: 'bus' as const, iconBg: '#1456E8', cardBg: '#D7EBFE',
    image: require('../../../assets/travel/travel-card-bus.webp'), ratio: 464 / 249,
  },
  {
    id: 'train', label: 'Train', sub: 'Book your train tickets',
    icon: 'train' as const, iconBg: '#F26A1B', cardBg: '#FFEED1',
    image: require('../../../assets/travel/travel-card-train.webp'), ratio: 466 / 249,
  },
  {
    id: 'flight', label: 'Flight', sub: 'Fly to your dream destination',
    icon: 'airplane' as const, iconBg: '#6D3FE0', cardBg: '#D9DEFE',
    image: require('../../../assets/travel/travel-card-flight.webp'), ratio: 464 / 251,
  },
  {
    id: 'hotel', label: 'Hotel', sub: 'Find the best stays',
    icon: 'bed' as const, iconBg: '#18A058', cardBg: '#D5F1F1',
    image: require('../../../assets/travel/travel-card-hotel.webp'), ratio: 466 / 251,
  },
];

export default function TravelScreen() {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { width } = useWindowDimensions();
  const cardWidth = (width - spacing.md * 2 - GAP) / 2;
  const cardHeight = Math.round((cardWidth * 376) / 470);
  const landmarksWidth = Math.round(width * 0.58);
  const landmarksHeight = Math.round((landmarksWidth * 292) / 424);
  const intercityArtWidth = Math.round((INTERCITY_HEIGHT * 614) / 264);

  return (
    <ScrollView
      style={styles().container}
      contentContainerStyle={{ paddingBottom: spacing.xl * 2 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero */}
      <View style={[styles().hero, { height: insets.top + 176 }]}>
        <Image
          source={LANDMARKS}
          style={{ position: 'absolute', right: 0, bottom: 0, width: landmarksWidth, height: landmarksHeight }}
          resizeMode="stretch"
        />
        <View style={{ paddingTop: insets.top + spacing.lg, paddingHorizontal: spacing.lg }}>
          <View style={styles().titleRow}>
            <Ionicons name="location" size={30} color="#FFC21A" />
            <Text style={styles().heroTitle}>Plan your</Text>
            <Text style={styles().heroTrip}>trip</Text>
          </View>
          <Text style={styles().heroSub}>Intercity rides, buses, trains and more</Text>
        </View>
      </View>

      <View style={styles().body}>
        {/* Intercity cab */}
        <Pressable
          style={styles().intercity}
          onPress={() => navigation.navigate('Intercity')}
          accessibilityRole="button"
          accessibilityLabel="Intercity cab, book now"
        >
          <Image
            source={INTERCITY_ART}
            style={{ position: 'absolute', right: 0, bottom: 0, width: intercityArtWidth, height: INTERCITY_HEIGHT }}
            resizeMode="stretch"
          />
          <View style={styles().availablePill}>
            <View style={styles().availableDot} />
            <Text style={styles().availableText}>Available now</Text>
          </View>
          <Text style={styles().intercityTitle}>Intercity cab</Text>
          <Text style={styles().intercitySub}>Shared seat or full cab, city to city</Text>
          <View style={styles().bookBtn}>
            <Text style={styles().bookText}>Book Now</Text>
            <Ionicons name="arrow-forward" size={16} color="#0F172A" />
          </View>
        </Pressable>

        {/* Bus, Train, Flight, Hotel */}
        <View style={styles().grid}>
          {MODES.map((m) => (
            <Pressable
              key={m.id}
              style={[styles().card, { width: cardWidth, height: cardHeight, backgroundColor: m.cardBg }]}
              onPress={() => localizedAlert(m.label, `${m.label} booking is coming soon.`)}
              accessibilityRole="button"
              accessibilityLabel={m.label}
            >
              <Image
                source={m.image}
                style={{ position: 'absolute', left: 0, bottom: 0, width: cardWidth, height: Math.round(cardWidth / m.ratio) }}
                resizeMode="stretch"
              />
              <View style={styles().cardHeader}>
                <View style={[styles().cardIcon, { backgroundColor: m.iconBg }]}>
                  <Ionicons name={m.icon} size={18} color="#FFFFFF" />
                </View>
                <View style={styles().cardTexts}>
                  <Text style={styles().cardTitle}>{m.label}</Text>
                  <Text style={styles().cardSub} numberOfLines={2}>{m.sub}</Text>
                </View>
              </View>
              <View style={styles().chevron}>
                <Ionicons name="chevron-forward" size={16} color="#0F172A" />
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: pageBg() },
  hero: { backgroundColor: HERO_BG, overflow: 'hidden' },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  heroTitle: { fontSize: 32, fontWeight: '800', color: '#FFFFFF', marginLeft: 6 },
  heroTrip: { fontSize: 34, fontWeight: '800', fontStyle: 'italic', color: '#FFC21A', marginLeft: 8 },
  heroSub: { fontSize: 14, color: '#FFFFFF', marginTop: 6 },
  body: {
    marginTop: -spacing.md,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: pageBg(),
    padding: spacing.md,
  },
  intercity: {
    height: INTERCITY_HEIGHT,
    borderRadius: 22,
    backgroundColor: INTERCITY_BG,
    overflow: 'hidden',
    padding: spacing.md,
    alignItems: 'flex-start',
  },
  availablePill: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
    borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4,
  },
  availableDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#12A150', marginRight: 6 },
  availableText: { fontSize: 11.5, fontWeight: '700', color: '#12A150' },
  intercityTitle: { fontSize: 26, fontWeight: '800', color: '#FFFFFF', marginTop: 6 },
  intercitySub: { fontSize: 13, color: '#FFFFFF', marginTop: 2 },
  bookBtn: {
    flexDirection: 'row', alignItems: 'center', marginTop: 10,
    backgroundColor: '#FFC21A', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 8,
  },
  bookText: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginRight: 8 },
  grid: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: GAP,
  },
  card: { borderRadius: 22, overflow: 'hidden', marginBottom: GAP, borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent' },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', padding: 10 },
  cardIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  cardTexts: { flex: 1, marginLeft: 8 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  cardSub: { fontSize: 10, lineHeight: 13, color: '#334155', marginTop: 1 },
  chevron: {
    position: 'absolute', top: 10, right: 10, width: 26, height: 26, borderRadius: 13,
    backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
  },
}));