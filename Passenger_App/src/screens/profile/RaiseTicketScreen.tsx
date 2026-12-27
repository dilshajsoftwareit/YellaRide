import { usePageStyle } from '../../theme/AppBackground';
import { localizedAlert ,
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../../i18n/Localized';

import { useState } from 'react';
import { View, StyleSheet, ScrollView, Switch, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { TOPICS, LAST_RIDE } from '../../data/helpTopics';
import { addTicket } from '../../services/tickets';
import { notify } from '../../services/notifications';
import HomeButton from '../../components/HomeButton';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'RaiseTicket'>;

export default function RaiseTicketScreen({ navigation, route }: Props) {
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const [categoryId, setCategoryId] = useState(route.params?.categoryId ?? 'other');
  const [message, setMessage] = useState('');
  const [withRide, setWithRide] = useState(!!route.params?.withRide);
  const [saving, setSaving] = useState(false);

  const onSubmit = async () => {
    if (message.trim().length < 10) {
      localizedAlert('Ticket', 'Please describe the problem in a few words (at least 10 letters).');
      return;
    }
    const topic = TOPICS.find((t) => t.id === categoryId) ?? TOPICS[TOPICS.length - 1];
    setSaving(true);
    try {
      await addTicket({
        categoryId: topic.id,
        category: topic.title,
        message: message.trim(),
        rideNote: withRide ? LAST_RIDE.place + ', ' + LAST_RIDE.when : null,
      });
      // In-app notification. Every ticket is a new one, so the key is unique.
      void notify({
        key: 'ticket:' + Date.now(),
        title: '🎫 Demo ticket saved',
        body: topic.title + ' ticket is saved. Demo only. Nothing was sent.',
        target: { type: 'none' },
      });
      localizedAlert('Ticket raised', 'Your ticket is saved. Demo only. Nothing was sent.');
      navigation.replace('Tickets');
    } catch {
      setSaving(false);
      localizedAlert('Could not save', 'Please try again.');
    }
  };

  return (
    <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Raise a ticket</Text>
        <HomeButton />
      </View>

      <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={styles().content} keyboardShouldPersistTaps="handled">
        <Text style={styles().label}>What is it about?</Text>
        <View style={styles().chips}>
          {TOPICS.map((t) => (
            <Pressable
              key={t.id}
              style={[styles().chip, categoryId === t.id && styles().chipOn]}
              onPress={() => setCategoryId(t.id)}
            >
              <Text style={[styles().chipText, categoryId === t.id && styles().chipTextOn]}>{t.title}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles().label}>Tell us what happened</Text>
        <TextInput keyboardAppearance={colors.scheme}
          style={styles().input}
          placeholder="Describe the problem"
          placeholderTextColor={colors.muted}
          multiline
          textAlignVertical="top"
          maxLength={500}
          value={message}
          onChangeText={setMessage}
        />
        <Text style={styles().count}>{message.length} / 500</Text>

        <View style={styles().rideRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles().rideTitle}>Attach my last ride</Text>
            <Text style={styles().rideSub} numberOfLines={1}>
              {LAST_RIDE.place} {'\u2022'} {LAST_RIDE.when}
            </Text>
          </View>
          <Switch value={withRide} onValueChange={setWithRide} trackColor={{ true: colors.power, false: colors.border }} thumbColor={colors.white} />
        </View>
      </ScrollView>

      <View style={[styles().footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable style={[styles().button, saving && styles().disabled]} onPress={onSubmit} disabled={saving}>
          {saving ? <ActivityIndicator color={colors.white} /> : <Text style={styles().buttonText}>Save demo ticket</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '700', color: colors.ink, marginLeft: 4 },
  content: { padding: spacing.md },
  label: { fontSize: 14, fontWeight: '700', color: colors.ink, marginTop: spacing.sm, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.button, borderWidth: 1.5,
    borderColor: colors.border, justifyContent: 'center', marginRight: spacing.sm, marginBottom: spacing.sm,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.power },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  chipTextOn: { color: colors.white },
  input: {
    minHeight: 140, borderRadius: radius.card, borderWidth: 1.5, borderColor: colors.border,
    padding: spacing.md, fontSize: 15, color: colors.ink,
  },
  count: { alignSelf: 'flex-end', marginTop: 4, fontSize: 12, color: colors.muted },
  rideRow: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.md, padding: spacing.md,
    borderRadius: radius.card, backgroundColor: colors.background,
  },
  rideTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  rideSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  button: { backgroundColor: colors.primary, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  disabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));