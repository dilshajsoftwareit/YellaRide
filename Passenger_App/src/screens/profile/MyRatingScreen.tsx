import { usePageStyle } from '../../theme/AppBackground';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
} from '../../i18n/Localized';
import { getMyRating, type MyRating } from '../../services/ratings';
import { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

const GUIDANCE: { icon: keyof typeof Ionicons.glyphMap; title: string; body: string }[] = [
  {
    icon: 'chatbubbles-outline',
    title: 'Know your Captain',
    body: 'Considerate communication helps make rides pleasant.',
  },
  {
    icon: 'time-outline',
    title: 'Timely',
    body: 'Confirm the pickup address and arrive at the pickup point on time.',
  },
  {
    icon: 'shield-checkmark-outline',
    title: 'Safety',
    body: 'Follow traffic rules and support a safe journey.',
  },
  {
    icon: 'heart-outline',
    title: 'Courtesy',
    body: 'Treat the driver and others respectfully.',
  },
];

export default function MyRatingScreen() {
  const pageStyle = usePageStyle();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [rating, setRating] = useState<MyRating | null>(null);

  useFocusEffect(
    useCallback(() => {
      getMyRating().then(setRating);
    }, [])
  );

  return (
    <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>My Rating</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles().content, { paddingBottom: insets.bottom + spacing.xl }]}
      >
        <Text style={styles().sectionTitle}>How is your rating calculated?</Text>
        <Text style={styles().body}>
          Your rating is the average of your past ride ratings, measured out of five stars. Riders and drivers rate one another after each ride.
        </Text>

        <Text style={[styles().sectionTitle, styles().understandingTitle]}>Understanding Ratings</Text>
        <Text style={styles().body}>
          Riders and drivers can rate one another after a ride. These tips help make every trip comfortable and safe for everyone.
        </Text>

        <View style={styles().guidanceList}>
          {GUIDANCE.map((item) => (
            <View key={item.title} style={styles().guidanceItem}>
              <View style={styles().illustration}>
                <Ionicons name={item.icon} size={28} color={colors.power} />
              </View>
              <View style={styles().guidanceCopy}>
                <Text style={styles().guidanceTitle}>{item.title}</Text>
                <Text style={styles().body}>{item.body}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles().summaryCard}>
          <View style={styles().summaryHeader}>
            <Text style={styles().summaryTitle}>Your rating summary</Text>
            {rating?.demo ? <Text style={styles().demoBadge}>Demo data</Text> : null}
          </View>
          {rating ? (
            <>
              <View style={styles().averageRow}>
                <Ionicons name="star" size={28} color="#F5B301" />
                <Text style={styles().average} translate={false}>{rating.average.toFixed(2)}</Text>
                <Text style={styles().outOf}>/ 5</Text>
              </View>
              <Text style={styles().body}>
                {rating.ratedRides} {rating.ratedRides === 1 ? 'rated ride' : 'rated rides'}
              </Text>
              {rating.demo ? <Text style={styles().demoNote}>Sample values for this prototype; they are not your account rating.</Text> : null}
            </>
          ) : (
            <Text style={styles().body}>No ratings yet</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm },
  headerTitle: { fontSize: 22, fontWeight: '800', color: colors.ink },
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  sectionTitle: { fontSize: 20, lineHeight: 27, fontWeight: '800', color: colors.section },
  understandingTitle: { marginTop: spacing.lg },
  body: { fontSize: 15, lineHeight: 22, color: colors.muted, marginTop: spacing.sm },
  guidanceList: { marginTop: spacing.md },
  guidanceItem: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  illustration: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.powerLight, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  guidanceCopy: { flex: 1, paddingTop: 2 },
  guidanceTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  summaryCard: { marginTop: spacing.lg, padding: spacing.md, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs },
  summaryTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  demoBadge: { color: colors.power, fontSize: 12, fontWeight: '700', backgroundColor: colors.powerLight, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: 12 },
  averageRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  average: { fontSize: 30, fontWeight: '800', color: colors.ink, marginLeft: spacing.sm },
  outOf: { fontSize: 16, color: colors.muted, marginLeft: 4 },
  demoNote: { marginTop: spacing.sm, fontSize: 12, lineHeight: 18, color: colors.muted },
}));
