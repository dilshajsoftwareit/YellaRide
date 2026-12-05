import { LocalizedText as Text, LocalizedTextInput as TextInput, LocalizedPressable as Pressable } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { PARCEL_TYPES, WEIGHTS } from '../../services/parcels';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import type { ParcelDraft } from '../../types/parcelDraft';
import { useParcelDraft } from '../../context/ParcelDraftContext';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelDetails'>;

export default function ParcelDetailsScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<ParcelDraft>(route.params.draft);
  const { setDraft: persistDraft } = useParcelDraft();
  useEffect(() => { setDraft(route.params.draft); persistDraft(route.params.draft); }, [route.params.draft, persistDraft]);
  const overLimit = draft.weightIndex >= 0 && !WEIGHTS[draft.weightIndex]?.ok;
  const issue = !draft.type ? 'Choose a parcel category.' : draft.weightIndex < 0 ? 'Choose the parcel weight.' : overLimit ? 'A parcel over 10 kg is too heavy for a bike.' : '';
  const updateDraft = (next: (current: ParcelDraft) => ParcelDraft) => {
    setDraft(next);
    persistDraft(next);
  };
  const continueToReview = () => { if (!issue) navigation.navigate('ParcelReview', { draft }); };

  const choice = (label: string, selected: boolean, onPress: () => void) => (
    <Pressable key={label} style={[styles().choice, selected && styles().choiceOn]} onPress={onPress} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected }}>
      <Text style={[styles().choiceText, selected && styles().choiceTextOn]}>{label}</Text>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView style={styles().keyboardAvoid} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles().screen, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back"><Ionicons name="arrow-back" size={24} color={colors.ink} /></Pressable>
        <Text style={styles().title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Parcel details</Text>
        <Pressable style={styles().settingsButton} onPress={() => navigation.navigate('Settings')} accessibilityRole="button" accessibilityLabel="Settings"><Ionicons name="settings-sharp" size={22} color={colors.white} /></Pressable>
      </View>
      <ScrollView style={styles().scrollView} contentContainerStyle={[styles().content, { paddingBottom: spacing.xl }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
        <Text style={styles().intro}>Tell us what you’re sending</Text>
        <Text style={styles().section}>Parcel category</Text><View style={styles().choices}>{PARCEL_TYPES.map((value) => choice(value, draft.type === value, () => updateDraft((current) => ({ ...current, type: value }))))}</View>
        <Text style={styles().section}>Weight</Text><View style={styles().choices}>{WEIGHTS.map((value, index) => choice(value.label, draft.weightIndex === index, () => updateDraft((current) => ({ ...current, weightIndex: index }))))}</View>
        {overLimit ? <Text style={styles().warning}>Parcels over 10 kg are too heavy for a bike. Choose a lighter parcel.</Text> : null}
        <Text style={styles().section}>Notes or handling details (optional)</Text>
        <TextInput style={styles().notes} multiline scrollEnabled value={draft.notes} onChangeText={(notes) => updateDraft((current) => ({ ...current, notes }))} placeholder="Add instructions for your parcel" placeholderTextColor={colors.muted} textAlignVertical="top" accessibilityLabel="Optional parcel notes" />
        {!!issue ? <Text style={styles().error} accessibilityRole="alert">{issue}</Text> : null}
      </ScrollView>
      <View style={[styles().footer, { paddingBottom: insets.bottom + 10 }]}><Pressable style={[styles().button, !!issue && styles().disabled]} disabled={!!issue} onPress={continueToReview} accessibilityRole="button" accessibilityState={{ disabled: !!issue }} accessibilityHint={issue || 'Review parcel details'}><Text style={styles().buttonText}>Review booking</Text></Pressable></View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  keyboardAvoid: { flex: 1 }, screen: { flex: 1, backgroundColor: colors.surface },
  header: { minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }, back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, title: { flex: 1, marginHorizontal: spacing.sm, color: colors.ink, fontSize: 20, fontWeight: '800' }, settingsButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, borderWidth: 4, borderColor: colors.subtleSurface, backgroundColor: colors.muted },
  scrollView: { flex: 1 }, content: { flexGrow: 1, paddingHorizontal: spacing.md, paddingTop: spacing.sm }, intro: { color: colors.muted, fontSize: 15, marginBottom: spacing.sm }, section: { color: colors.ink, fontSize: 16, fontWeight: '800', marginTop: spacing.md, marginBottom: spacing.sm }, choices: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.sm, rowGap: spacing.sm }, choice: { minHeight: 48, maxWidth: '100%', justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface }, choiceOn: { backgroundColor: colors.power, borderColor: colors.power }, choiceText: { color: colors.ink, fontSize: 14, fontWeight: '600', textAlign: 'center', flexShrink: 1 }, choiceTextOn: { color: colors.white }, warning: { color: colors.danger, fontSize: 13, lineHeight: 18, marginTop: spacing.xs }, error: { color: colors.danger, fontSize: 13, marginTop: spacing.md }, notes: { height: 132, padding: spacing.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.button, color: colors.ink, fontSize: 15 }, footer: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.surface }, button: { minHeight: 54, borderRadius: radius.button, backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center' }, buttonText: { color: colors.white, fontSize: 16, fontWeight: '800' }, disabled: { backgroundColor: colors.disabledSurface },
}));
