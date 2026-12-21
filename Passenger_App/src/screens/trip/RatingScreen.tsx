import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable,
  LocalizedTextInput as TextInput
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, Image, Keyboard, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { submitRating } from '../../services/rides';
import { notify } from '../../services/notifications';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Rating'>;

// Page colour in dark theme (same as the top edge of footer-wave-dark.png).
const DARK_BG: [string, string, string] = ['#0E121B', '#0E121B', '#0E121B'];

// Same pictures as the other screens.
const planImages = {
  footer: require('../../../assets/plan/footer-wave.png'),
  footerDark: require('../../../assets/plan/footer-wave-dark.png'),
};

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
  const { width: screenW } = useWindowDimensions();
  const footerH = Math.round(screenW * 0.30);     // visible footer height (above the system bar)
  const footerImgH = Math.round(screenW / 1.988); // footer-wave.png is 815x410
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [thanks, setThanks] = useState(false);

  // Hide the footer picture while the keyboard is open so the form keeps its space.
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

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
      <LinearGradient
        colors={colors.scheme === 'dark' ? DARK_BG : ['#DCEAFF', '#EEF4FF', '#FFFFFF']}
        locations={[0, 0.45, 1]}
        style={styles().thanks}
      >
        <Ionicons name="heart" size={72} color={colors.power} />
        <Text style={styles().thanksTitle}>Thank you!</Text>
        <Text style={styles().sub}>Your feedback helps keep rides safe.</Text>
      </LinearGradient>
    );
  }

  return (
    <KeyboardAvoidingView style={styles().container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <LinearGradient
        colors={colors.scheme === 'dark' ? DARK_BG : ['#DCEAFF', '#EEF4FF', '#FFFFFF']}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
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

      <View style={styles().footer}>
        <Pressable style={[styles().button, busy && styles().disabled]} onPress={onSubmit} disabled={busy}>
          {busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles().buttonText}>Submit</Text>}
        </Pressable>

        {/* Footer picture below the Submit button (hidden while typing) */}
        {keyboardOpen ? (
          <View style={{ height: spacing.sm }} />
        ) : (
          <View style={[styles().footerWrap, { height: footerH + insets.bottom }]} pointerEvents="none">
            <Image
              source={colors.scheme === 'dark' ? planImages.footerDark : planImages.footer}
              style={[styles().footerImage, { width: screenW, height: footerImgH }]}
              resizeMode="cover"
            />
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.scheme === 'dark' ? '#0E121B' : '#EEF4FF' },
  content: { padding: spacing.lg, alignItems: 'center' },
  skip: {
    alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 18, borderRadius: 20, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
    elevation: 2, shadowColor: '#1F3A6B', shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  skipText: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  avatar: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: colors.powerLight,
    alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm,
  },
  avatarText: { fontSize: 34, fontWeight: '800', color: colors.power },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, textAlign: 'center', marginTop: spacing.md },
  sub: { fontSize: 14, color: colors.muted, marginTop: 6 },
  stars: { flexDirection: 'row', marginTop: spacing.md },
  section: { alignSelf: 'flex-start', fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: spacing.lg, marginBottom: spacing.sm },
  chips: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    minHeight: 44, paddingHorizontal: spacing.md, borderRadius: 22, borderWidth: 1.5,
    borderColor: colors.scheme === 'dark' ? colors.border : 'transparent', backgroundColor: colors.surface, justifyContent: 'center', marginRight: spacing.sm, marginBottom: spacing.sm,
    elevation: 2, shadowColor: '#1F3A6B', shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  chipOn: { backgroundColor: colors.power, borderColor: colors.power },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  chipTextOn: { color: colors.white },
  input: {
    alignSelf: 'stretch', minHeight: 90, marginTop: spacing.md, borderRadius: 22,
    backgroundColor: colors.surface, padding: spacing.md, fontSize: 15,
    borderWidth: 1, borderColor: colors.scheme === 'dark' ? colors.border : 'transparent',
    color: colors.ink, textAlignVertical: 'top',
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
  },
  footer: { paddingTop: spacing.sm },
  footerWrap: { marginTop: spacing.md, overflow: 'hidden' },
  footerImage: { position: 'absolute', left: 0, bottom: 0 },
  button: { marginHorizontal: spacing.md, backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  disabled: { backgroundColor: colors.disabledSurface },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  thanks: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  thanksTitle: { fontSize: 28, fontWeight: '800', color: colors.ink, marginTop: spacing.md },
}));