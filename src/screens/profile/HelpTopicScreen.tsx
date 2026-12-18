import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { TOPICS } from '../../data/helpTopics';
import HomeButton from '../../components/HomeButton';
import { colors, spacing, radius } from '../../theme/colors';
import PlanFooter from '../../components/ui/PlanFooter';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'HelpTopic'>;

export default function HelpTopicScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const topic = TOPICS.find((t) => t.id === route.params.topicId);
  const [open, setOpen] = useState<number | null>(null);

  const onCall = () => {
    localizedAlert('Demo support', 'Phone support is unavailable. You can save an issue on this device.');
  };

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle} numberOfLines={2}>{topic ? topic.title : 'Help'}</Text>
        <HomeButton />
      </View>

      <ScrollView contentContainerStyle={styles().content} showsVerticalScrollIndicator={false}>
        {topic ? (
          <View style={styles().card}>
            {topic.faqs.map((f, i) => {
              const on = open === i;
              return (
                <Pressable
                  key={f.q}
                  style={[styles().faq, i > 0 && styles().faqBorder]}
                  onPress={() => setOpen(on ? null : i)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles().q}>{f.q}</Text>
                    {on && <Text style={styles().a}>{f.a}</Text>}
                  </View>
                  <Ionicons name={on ? 'chevron-up' : 'chevron-down'} size={20} color={colors.ink} />
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Text style={styles().a}>This topic is not available.</Text>
        )}

        <Text style={styles().still}>Still need help?</Text>
        <Pressable
          style={styles().primary}
          onPress={() => navigation.navigate('RaiseTicket', { categoryId: topic ? topic.id : undefined })}
        >
          <Ionicons name="create-outline" size={20} color={colors.white} />
          <Text style={styles().primaryText}>Raise a ticket</Text>
        </Pressable>
        <Pressable style={styles().outline} onPress={onCall}>
          <Ionicons name="call-outline" size={20} color={colors.power} />
          <Text style={styles().outlineText}>Call support</Text>
        </Pressable>
      </ScrollView>
      <PlanFooter />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '800', color: colors.ink, marginLeft: 4 },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, elevation: 2, overflow: 'hidden' },
  faq: { flexDirection: 'row', alignItems: 'center', padding: spacing.md },
  faqBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  q: { fontSize: 15, fontWeight: '700', color: colors.ink },
  a: { fontSize: 14, color: colors.muted, marginTop: 6, lineHeight: 20 },
  still: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: spacing.lg, marginBottom: spacing.sm },
  primary: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 52,
    borderRadius: radius.button, backgroundColor: colors.power,
  },
  primaryText: { marginLeft: 8, fontSize: 16, fontWeight: '700', color: colors.white },
  outline: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 52, marginTop: spacing.sm,
    borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.power, backgroundColor: colors.surface,
  },
  outlineText: { marginLeft: 8, fontSize: 16, fontWeight: '700', color: colors.power },
}));