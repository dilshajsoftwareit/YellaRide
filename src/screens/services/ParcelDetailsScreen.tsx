import { LocalizedText as Text, LocalizedTextInput as TextInput, LocalizedPressable as Pressable } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { PARCEL_TYPES, WEIGHTS } from '../../services/parcels';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import { useParcelDraft } from '../../context/ParcelDraftContext';

type Props = NativeStackScreenProps<RootStackParamList, 'ParcelDetails'>;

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

export default function ParcelDetailsScreen({ navigation, route }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { draft, setDraft } = useParcelDraft();
  const baseDraft = route.params.draft;
  const [type, setType] = useState(baseDraft.type || draft.type);
  const [weightIndex, setWeightIndex] = useState(
    baseDraft.weightIndex >= 0 ? baseDraft.weightIndex : draft.weightIndex
  );
  const [notes, setNotes] = useState(baseDraft.notes || draft.notes);

  // Footer picture height from the screen width. Falls back to a normal shape if the size is unknown.
  const footerSource = Image.resolveAssetSource(FOOTER);
  const footerW = footerSource?.width ?? 0;
  const footerHt = footerSource?.height ?? 0;
  const footerH = footerW > 0 && footerHt > 0 ? Math.round((width * footerHt) / footerW) : Math.round(width * 0.4);

  const canContinue = !!type && weightIndex >= 0 && !!WEIGHTS[weightIndex]?.ok;

  const save = () => {
    if (!type || weightIndex < 0 || !WEIGHTS[weightIndex]?.ok) return;
    const next = { ...baseDraft, type, weightIndex, notes: notes.trim() };
    setDraft(next);
    if (route.params.returnTo === 'ParcelReview') navigation.navigate('ParcelReview', { draft: next });
    else navigation.navigate('ParcelVehicle', { draft: next });
  };

  return (
    <View style={[styles().screen, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={26} color={deepColor()} />
        </Pressable>
        <Ionicons name="cube" size={28} color={colors.power} />
        <Text style={styles().title}>Parcel details</Text>
      </View>

      <ScrollView contentContainerStyle={[styles().content, { paddingBottom: footerH + 100 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles().card}>
          <Text style={styles().section}>Parcel type</Text>
          <View style={styles().chips}>
            {PARCEL_TYPES.map((item) => (
              <Pressable
                key={item}
                style={[styles().chip, type === item && styles().chipOn]}
                onPress={() => setType(item)}
                accessibilityRole="button"
                accessibilityState={{ selected: type === item }}
              >
                <Text style={[styles().chipText, type === item && styles().chipTextOn]}>{item}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles().card}>
          <Text style={styles().section}>Weight</Text>
          <View style={styles().chips}>
            {WEIGHTS.map((weight, index) => (
              <Pressable
                key={weight.label}
                style={[styles().chip, weightIndex === index && styles().chipOn, !weight.ok && styles().chipOff]}
                onPress={() => setWeightIndex(index)}
                accessibilityRole="button"
                accessibilityState={{ selected: weightIndex === index, disabled: !weight.ok }}
                disabled={!weight.ok}
              >
                <Text style={[styles().chipText, weightIndex === index && styles().chipTextOn]}>{weight.label}</Text>
              </Pressable>
            ))}
          </View>
          {weightIndex >= 0 && !WEIGHTS[weightIndex]?.ok ? (
            <Text style={styles().warning}>Parcels over 10 kg are too heavy for a bike. Choose a lighter parcel.</Text>
          ) : null}
        </View>

        <View style={styles().card}>
          <Text style={styles().section}>Delivery notes</Text>
          <TextInput
            style={styles().notes}
            value={notes}
            onChangeText={setNotes}
            placeholder="Fragile, handle with care..."
            placeholderTextColor={colors.muted}
            multiline
            maxLength={300}
            accessibilityLabel="Delivery notes"
          />
          <Text style={styles().counter}>{notes.length}/300</Text>
        </View>
      </ScrollView>

      <View style={styles().footer} pointerEvents="box-none">
        <View style={styles().footerButtonWrap}>
          <Pressable
            style={[styles().save, !canContinue && styles().disabled]}
            onPress={save}
            disabled={!canContinue}
            accessibilityRole="button"
            accessibilityLabel="Continue to choose a vehicle"
          >
            <Text style={styles().saveText}>Continue</Text>
          </Pressable>
        </View>
        <Image source={isDark() ? FOOTER_DARK : FOOTER} style={{ width, height: footerH }} resizeMode="stretch" pointerEvents="none" />
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: pageColor() },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: spacing.xs },
  title: { fontSize: 22, fontWeight: '800', color: deepColor(), marginLeft: spacing.sm },
  content: { padding: spacing.md },
  card: {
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
  section: { fontSize: 21, fontWeight: '800', color: deepColor(), marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: softColor(), backgroundColor: colors.surface, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.powerLight, borderColor: colors.power, borderWidth: 1.5 },
  chipOff: { opacity: 0.55 },
  chipText: { color: colors.ink, fontWeight: '700' },
  chipTextOn: { color: colors.power },
  warning: { color: colors.danger, fontSize: 13, marginTop: spacing.sm },
  notes: { minHeight: 120, borderRadius: 20, borderWidth: 1, borderColor: softColor(), backgroundColor: colors.surface, color: colors.ink, padding: spacing.md, fontSize: 15, textAlignVertical: 'top' },
  counter: { color: colors.muted, fontSize: 12, textAlign: 'right', marginTop: 4 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  footerButtonWrap: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  save: { minHeight: 56, borderRadius: 28, backgroundColor: colors.power, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.55 },
  saveText: { color: colors.white, fontSize: 17, fontWeight: '800' },
}));