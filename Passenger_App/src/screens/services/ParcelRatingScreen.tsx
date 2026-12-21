import { LocalizedText as Text, LocalizedPressable as Pressable, LocalizedTextInput as TextInput } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelRating'>;

const TAGS = ['On time', 'Careful with parcel', 'Polite', 'Easy handover', 'Late', 'Rude'];
const LABELS = ['', 'Very bad', 'Bad', 'Okay', 'Good', 'Excellent'];

const FOOTER = require('../../../assets/plan/footer-wave.png');
const FOOTER_DARK = require('../../../assets/plan/footer-wave-dark.png');
const PAGE = '#EAF5FF';
const DEEP = '#0B2A8A';
const SOFT_BLUE = '#B5D3F5';
const DARK_PAGE = '#0E121B';
const DARK_DEEP = '#CFE0FF';
const isDark = () => colors.scheme === 'dark';
const pageColor = () => (isDark() ? DARK_PAGE : PAGE);
const deepColor = () => (isDark() ? DARK_DEEP : DEEP);
const softColor = () => (isDark() ? colors.border : SOFT_BLUE);

export default function ParcelRatingScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { parcel, total } = route.params;
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');

  // Footer picture height from the screen width. Falls back to a normal shape if the size is unknown.
  const footerSource = Image.resolveAssetSource(FOOTER);
  const footerW = footerSource?.width ?? 0;
  const footerHt = footerSource?.height ?? 0;
  const footerH = footerW > 0 && footerHt > 0 ? Math.round((width * footerHt) / footerW) : Math.round(width * 0.4);

  const goHome = () => navigation.reset({ index: 0, routes: [{ name: 'Main' }] });

  const submit = async () => {
    if (stars < 1) return;
    try {
      // Saved on this phone for now. Later: send to the API.
      const phone = (await AsyncStorage.getItem('userPhone')) ?? 'guest';
      await AsyncStorage.setItem('parcelRating:' + phone + ':' + parcel.id, JSON.stringify({ stars, tags, comment: comment.trim() }));
    } catch (error) {
      console.warn('Saving the parcel rating failed:', error);
    }
    goHome();
  };

  const toggleTag = (tag: string) => setTags((current) => (current.includes(tag) ? current.filter((value) => value !== tag) : [...current, tag]));

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles().screen, { paddingTop: insets.top }]}>
        <View style={styles().header}>
          <Text style={styles().title}>Rate your delivery</Text>
          <Pressable onPress={goHome} hitSlop={10} accessibilityRole="button" accessibilityLabel="Skip rating">
            <Text style={styles().skip}>Skip</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={[styles().content, { paddingBottom: footerH + 100 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles().card}>
            <View style={styles().rider}>
              <View style={styles().avatar}><Text style={styles().avatarText} translate={false}>{parcel.rider.name.charAt(0)}</Text></View>
              <Text style={styles().riderName} translate={false}>{parcel.rider.name}</Text>
              <Text style={styles().muted} translate={false}>{parcel.type} {'·'} {'₹'}{total} paid</Text>
            </View>

            <Text style={styles().question}>How was your parcel delivery?</Text>
            <View style={styles().stars}>
              {[1, 2, 3, 4, 5].map((value) => (
                <Pressable key={value} onPress={() => setStars(value)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${value} star${value > 1 ? 's' : ''}`} accessibilityState={{ selected: stars >= value }}>
                  <Ionicons name={stars >= value ? 'star' : 'star-outline'} size={44} color={stars >= value ? '#F5B301' : softColor()} />
                </Pressable>
              ))}
            </View>
            <Text style={styles().label}>{LABELS[stars]}</Text>
          </View>

          <View style={styles().card}>
            <View style={styles().tags}>
              {TAGS.map((tag) => {
                const on = tags.includes(tag);
                return (
                  <Pressable key={tag} style={[styles().tag, on && styles().tagOn]} onPress={() => toggleTag(tag)} accessibilityRole="button" accessibilityState={{ selected: on }}>
                    <Text style={[styles().tagText, on && styles().tagTextOn]}>{tag}</Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              style={styles().input}
              value={comment}
              onChangeText={setComment}
              placeholder="Add a comment (optional)"
              placeholderTextColor={colors.muted}
              multiline
              maxLength={200}
              accessibilityLabel="Comment"
            />
          </View>
        </ScrollView>

        <View style={styles().footer} pointerEvents="box-none">
          <View style={styles().footerButtonWrap}>
            <Pressable style={[styles().button, stars < 1 && styles().disabled]} onPress={() => { void submit(); }} disabled={stars < 1} accessibilityRole="button" accessibilityState={{ disabled: stars < 1 }}>
              <Text style={styles().buttonText}>Submit rating</Text>
            </Pressable>
          </View>
          <Image source={isDark() ? FOOTER_DARK : FOOTER} style={{ width, height: footerH }} resizeMode="stretch" pointerEvents="none" />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: pageColor() },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md },
  title: { color: deepColor(), fontSize: 22, fontWeight: '800' },
  skip: { color: colors.power, fontSize: 16, fontWeight: '700' },
  content: { padding: spacing.md },
  card: {
    alignItems: 'center',
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: softColor(),
    borderRadius: 24,
    backgroundColor: colors.surface,
    shadowColor: '#1B5FA8',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  rider: { alignItems: 'center', marginTop: spacing.xs },
  avatar: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.powerLight },
  avatarText: { color: colors.power, fontSize: 32, fontWeight: '800' },
  riderName: { marginTop: spacing.sm, color: deepColor(), fontSize: 19, fontWeight: '800' },
  muted: { marginTop: 2, color: colors.muted, fontSize: 13 },
  question: { marginTop: spacing.lg, color: deepColor(), fontSize: 18, fontWeight: '800' },
  stars: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  label: { minHeight: 24, marginTop: spacing.sm, color: colors.ink, fontSize: 16, fontWeight: '700' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  tag: { minHeight: 42, paddingHorizontal: spacing.md, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: softColor(), backgroundColor: colors.surface },
  tagOn: { borderWidth: 1.5, borderColor: colors.power, backgroundColor: colors.powerLight },
  tagText: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  tagTextOn: { color: colors.power },
  input: { alignSelf: 'stretch', minHeight: 90, marginTop: spacing.lg, padding: spacing.md, borderWidth: 1, borderColor: softColor(), borderRadius: 20, backgroundColor: colors.surface, color: colors.ink, fontSize: 15, textAlignVertical: 'top' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  footerButtonWrap: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  button: { minHeight: 56, borderRadius: 28, backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.55 },
  buttonText: { color: colors.white, fontSize: 17, fontWeight: '800' },
}));