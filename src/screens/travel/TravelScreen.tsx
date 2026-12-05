import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import { useNavigation } from '@react-navigation/native';

const MODES = [
  { id: 'bus', label: 'Bus', icon: 'bus-outline' as const },
  { id: 'train', label: 'Train', icon: 'train-outline' as const },
  { id: 'flight', label: 'Flight', icon: 'airplane-outline' as const },
  { id: 'hotel', label: 'Hotel', icon: 'bed-outline' as const },
];

export default function TravelScreen() {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  return (
    <ScrollView
      style={styles().container}
      contentContainerStyle={{ paddingBottom: spacing.xl }}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero */}
      <View style={[styles().hero, { paddingTop: insets.top + spacing.lg }]}>
        <Text style={styles().heroTitle}>Plan your trip</Text>
        <Text style={styles().heroSub}>Intercity rides, buses, trains and more</Text>
        <Ionicons name="airplane" size={120} color="rgba(255,255,255,0.15)" style={styles().heroArt} />
      </View>

      <View style={styles().body}>
        {/* Intercity (S27) */}
        <Pressable
          style={styles().featured}
              onPress={() => navigation.navigate('Intercity')}      
         >
          <View style={styles().featuredIcon}>
            <Ionicons name="car-sport" size={34} color={colors.power} />
          </View>
          <View style={{ flex: 1, marginHorizontal: spacing.md }}>
            <Text style={styles().featuredTitle}>Intercity cab</Text>
            <Text style={styles().featuredSub}>Shared seat or full cab, city to city</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={colors.ink} />
        </Pressable>

        {/* Other modes */}
        <View style={styles().grid}>
          {MODES.map((m) => (
            <Pressable
              key={m.id}
              style={styles().card}
              onPress={() => localizedAlert(m.label, `${m.label} booking is coming soon.`)}
            >
              <Text style={styles().cardTitle}>{m.label}</Text>
              <View style={styles().soon}>
                <Text style={styles().soonText}>Coming soon</Text>
              </View>
              <Ionicons name={m.icon} size={52} color={colors.power} style={styles().cardIcon} />
            </Pressable>
          ))}
        </View>

        <View style={styles().banner}>
          <View style={{ flex: 1 }}>
            <Text style={styles().bannerTitle}>Experiences you will remember</Text>
            <Text style={styles().bannerSub}>Tours and day trips, coming soon</Text>
          </View>
          <Ionicons name="sunny" size={44} color="#F5B301" />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  hero: {
    backgroundColor: colors.power,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl + spacing.md,
    overflow: 'hidden',
  },
  heroTitle: { fontSize: 30, fontWeight: '800', color: colors.white },
  heroSub: { fontSize: 15, color: colors.powerLight, marginTop: 6 },
  heroArt: { position: 'absolute', right: 16, bottom: 8 },
  body: {
    marginTop: -spacing.md,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  featured: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.powerLight,
  },
  featuredIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  featuredSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: spacing.md },
  card: {
    width: '48.5%',
    height: 130,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  cardTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  soon: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: colors.background,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  soonText: { fontSize: 11, fontWeight: '700', color: colors.muted },
  cardIcon: { position: 'absolute', right: 10, bottom: 8 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.warningSurface,
  },
  bannerTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  bannerSub: { fontSize: 13, color: colors.muted, marginTop: 4 },
}));