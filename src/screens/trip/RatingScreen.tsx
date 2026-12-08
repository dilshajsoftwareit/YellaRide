import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { submitRating } from '../../services/rides';
import { notify } from '../../services/notifications';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Rating'>;

const GOOD_TAGS = ['Polite driver', 'Safe driving', 'Clean vehicle', 'Good route', 'On time'];
const ISSUE_TAGS = ['Rude behaviour', 'Unsafe driving', 'Vehicle not clean', 'Took a longer route', 'Asked for extra money'];

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles().chip, on && styles().chipOn]}>
      <Text style={[styles().chipText, on && styles().chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export default function RatingScreen({ navigation, route }: Props) {
  useAppTheme();
  const { rideId, driver } = route.params;
  const insets = useSafeAreaInsets();
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [thanks, setThanks] = useState(false);

  const low = stars > 0 && stars <= 2;
  const options = low ? ISSUE_TAGS : GOOD_TAGS;

  const goHome = () => navigation.reset({ index: 0, routes: [{ name: 'Main' }] });

  // Skipping leaves a reminder in Notifications, so the rating can still be done later.
  const onSkip = () => {
    void notify({
      key: 'rate-skipped:' + rideId,
      title: '⭐ Rate your driver',
      body: 'How was your ride with ' + driver.name + '? Tap to open the ride.',
      target: { type: 'ride', id: rideId },
    });
    goHome();
  };

  const pickStars = (n: number) => {
    if ((n <= 2) !== low) setTags([]); // switch between good tags and issue tags
    setStars(n);
  };

  const toggleTag = (t: string) =>
    setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]));

  const onSubmit = async () => {
    if (stars === 0) {
      localizedAlert('Rating', 'Please tap a star rating.');
      return;
    }
    setBusy(true);
    try {
      // The tip is now chosen and paid on the Trip Summary screen, so it is 0 here.
      await submitRating(rideId, { stars, tags, tip: 0, comment });
      setThanks(true);
      setTimeout(goHome, 1500);
    } catch (e) {
      setBusy(false);
      localizedAlert('Could not submit', 'Please try again.');
    }
  };

  if (thanks) {
    return (
      <View style={styles().thanks}>
        <Ionicons name="heart" size={72} color={colors.power} />
        <Text style={styles().thanksTitle}>Thank you!</Text>
        <Text style={styles().sub}>Your feedback helps keep rides safe.</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles().container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles().content, { paddingTop: insets.top + 16 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Pressable style={styles().skip} onPress={onSkip}>
          <Text style={styles().skipText}>Skip</Text>
        </Pressable>

        <View style={styles().avatar}>
          <Text style={styles().avatarText} translate={false}>{driver.name.charAt(0)}</Text>
        </View>
        <Text style={styles().title} translate={false}>How was your ride with {driver.name}?</Text>

        <View style={styles().stars}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => pickStars(n)} hitSlop={6}>
              <Ionicons name={n <= stars ? 'star' : 'star-outline'} size={44} color="#F5B301" />
            </Pressable>
          ))}
        </View>

        {stars > 0 && (
          <>
            <Text style={styles().section}>{low ? 'What went wrong?' : 'What went well?'}</Text>
            <View style={styles().chips}>
              {options.map((t) => (
                <Chip key={t} label={t} on={tags.includes(t)} onPress={() => toggleTag(t)} />
              ))}
            </View>
          </>
        )}

        <TextInput keyboardAppearance={colors.scheme}
          style={styles().input}
          placeholder={low ? 'Tell us more about the issue' : 'Write a comment (optional)'}
          placeholderTextColor={colors.muted}
          multiline
          value={comment}
          onChangeText={setComment}
        />
      </ScrollView>

      <View style={[styles().footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable style={[styles().button, busy && styles().disabled]} onPress={onSubmit} disabled={busy}>
          {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles().buttonText}>Submit</Text>}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: spacing.lg, alignItems: 'center' },
  skip: { alignSelf: 'flex-end', padding: spacing.sm },
  skipText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  avatar: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: colors.powerLight,
    alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm,
  },
  avatarText: { fontSize: 34, fontWeight: '800', color: colors.power },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, textAlign: 'center', marginTop: spacing.md },
  sub: { fontSize: 14, color: colors.muted, marginTop: 6 },
  stars: { flexDirection: 'row', marginTop: spacing.md },
  section: { alignSelf: 'flex-start', fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: spacing.lg, marginBottom: spacing.sm },
  chips: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.button, borderWidth: 1.5,
    borderColor: colors.border, justifyContent: 'center', marginRight: spacing.sm, marginBottom: spacing.sm,
  },
  chipOn: { backgroundColor: colors.power, borderColor: colors.power },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  chipTextOn: { color: colors.white },
  input: {
    alignSelf: 'stretch', minHeight: 90, marginTop: spacing.md, borderRadius: radius.card,
    borderWidth: 1.5, borderColor: colors.border, padding: spacing.md, fontSize: 15,
    color: colors.ink, textAlignVertical: 'top',
  },
  footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  button: { backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  disabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  thanks: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  thanksTitle: { fontSize: 28, fontWeight: '800', color: colors.ink, marginTop: spacing.md },
}));