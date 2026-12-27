import { usePageStyle } from '../../theme/AppBackground';
import { localizedAlert ,
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';

import { useCallback, useState } from 'react';
import { useWindowDimensions, ScrollView, View, StyleSheet, FlatList, type NativeSyntheticEvent, type NativeScrollEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { getEmergencyContact, type EmergencyContact } from '../../services/emergency';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Safety'>;
type IconName = keyof typeof Ionicons.glyphMap;

type SafetyCard = { id: string; title: string; big?: string; icon: IconName; bg: string; fg: string };

const getSafetyCards = (): SafetyCard[] => [
  { id: 'checks', title: 'Proactive safety checks', big: '24x7', icon: 'shield-checkmark', bg: colors.ink, fg: '#FFC107' },
  { id: 'share', title: 'Share live location', icon: 'navigate-circle', bg: colors.powerLight, fg: colors.primary },
  { id: 'sos', title: 'SOS alert', icon: 'alert-circle', bg: colors.dangerSurface, fg: '#D93025' },
  { id: 'verified', title: 'Verified drivers', icon: 'checkmark-done-circle', bg: colors.successSurface, fg: '#2E9E5B' },
];

const GAP = 14;

export default function SafetyScreen({ navigation }: Props) {
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cardW = Math.round(width * 0.62);
  const cards = getSafetyCards();
  const [index, setIndex] = useState(0);
  const [contact, setContact] = useState<EmergencyContact | null>(null);

  // Reload every time the screen opens, so a new contact shows straight away.
  useFocusEffect(
    useCallback(() => {
      getEmergencyContact().then(setContact);
    }, [])
  );

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (cardW + GAP));
    setIndex(Math.max(0, Math.min(cards.length - 1, i)));
  };

  const onKnowMore = () =>
    localizedAlert(
      'Your safety on YellaRide',
      'Proactive safety checks: we watch for route deviations and long stops during your ride.\n\n' +
        'Share live location: send your trip to people you trust.\n\n' +
        'SOS alert: reach emergency help from your ride screen.\n\n' +
        'Verified drivers: every driver is checked before joining.'
    );

  return (
    <View style={[styles().container, { paddingTop: insets.top, paddingBottom: insets.bottom }, pageStyle]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Safety toolkit</Text>
      </View>

      <Text style={styles().intro}>
        At YellaRide, your safety comes first. Here are some measures and provisions to keep you safe.
      </Text>
      <Pressable onPress={onKnowMore} hitSlop={8}>
        <Text style={styles().know}>Know more</Text>
      </Pressable>

      <ScrollView contentContainerStyle={{ paddingBottom: spacing.md }}>
        <FlatList
          data={cards}
          keyExtractor={(c) => c.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardW + GAP}
          decelerationRate="fast"
          onScroll={onScroll}
          scrollEventThrottle={16}
          style={styles().carousel}
          contentContainerStyle={{ paddingHorizontal: spacing.md }}
          renderItem={({ item }) => (
            <View style={{ width: cardW, marginRight: GAP }}>
              <View style={[styles().card, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={92} color={item.fg} />
                {item.big ? <Text style={[styles().big, { color: item.fg }]}>{item.big}</Text> : null}
              </View>
              <Text style={styles().caption} numberOfLines={2}>{item.title}</Text>
            </View>
          )}
        />

        <View style={styles().dots}>
          {cards.map((c, i) => (
            <View key={c.id} style={[styles().dot, i === index && styles().dotOn]} />
          ))}
        </View>

        <Text style={styles().section}>Settings</Text>
        <Pressable style={styles().setting} onPress={() => navigation.navigate('EmergencyContacts')}>
          <View style={{ flex: 1 }}>
            <Text style={styles().settingTitle}>Trusted contacts</Text>
            <Text style={styles().settingSub} translate={false}>
              {contact
                ? contact.name + ' \u2022 +91 ' + contact.phone
                : 'Share ride trip details with your loved ones in a single tap'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={colors.power} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flexShrink: 1, fontSize: 26, fontWeight: '800', color: colors.ink, marginLeft: 6 },
  intro: { fontSize: 18, color: colors.ink, lineHeight: 26, paddingHorizontal: spacing.md, marginTop: spacing.sm },
  know: { fontSize: 18, fontWeight: '600', color: colors.power, paddingHorizontal: spacing.md, marginTop: 6 },
  carousel: { flexGrow: 0, marginTop: spacing.lg },
  card: {
    height: 210, borderRadius: radius.card, alignItems: 'center', justifyContent: 'center',
  },
  big: { fontSize: 34, fontWeight: '800', marginTop: 4 },
  caption: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: spacing.sm, paddingHorizontal: 4 },
  dots: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border, marginHorizontal: 3 },
  dotOn: { width: 28, backgroundColor: colors.ink },
  section: { fontSize: 26, fontWeight: '800', color: colors.ink, paddingHorizontal: spacing.md, marginTop: spacing.xl },
  setting: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: spacing.md, marginTop: spacing.md,
    padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.surface, elevation: 1,
  },
  settingTitle: { fontSize: 20, fontWeight: '800', color: colors.ink },
  settingSub: { fontSize: 17, color: colors.muted, marginTop: 4, lineHeight: 24 },
}));