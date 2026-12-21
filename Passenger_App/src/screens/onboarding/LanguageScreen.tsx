import { useAppTheme } from '../../theme/ThemeProvider';
import { LocalizedText as Text, LocalizedPressable as Pressable } from '../../i18n/Localized';
import { Animated, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageProvider';
import { languageOptions, type LanguageCode } from '../../i18n/catalog';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { colors, radius, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';
import YellaRideLogo from '../../components/brand/YellaRideLogo';
import LanguageChoiceIllustration from '../../components/onboarding/illustrations/LanguageChoiceIllustration';

type Props = NativeStackScreenProps<RootStackParamList, 'Language'>;

const LANGUAGE_GLYPHS: Record<LanguageCode, string> = {
  en: 'A',
  te: 'అ',
  hi: 'अ',
};

function LanguageCard({
  code,
  label,
  subtitle,
  selected,
  onSelect,
}: {
  code: LanguageCode;
  label: string;
  subtitle: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const [scale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    return () => scale.stopAnimation();
  }, [scale]);

  const pressIn = () => {
    scale.stopAnimation();
    Animated.spring(scale, {
      toValue: 0.98,
      speed: 30,
      bounciness: 2,
      useNativeDriver: true,
    }).start();
  };
  const pressOut = () => {
    scale.stopAnimation();
    Animated.spring(scale, {
      toValue: 1,
      speed: 24,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={[
      styles().languageCard,
      selected && styles().languageCardSelected,
      { transform: [{ scale }] },
    ]}>
      <Pressable
        style={styles().cardPressable}
        onPress={onSelect}
        onPressIn={pressIn}
        onPressOut={pressOut}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={`${label}, ${selected ? 'selected' : 'not selected'}`}
      >
        <View style={[styles().languageIcon, selected && styles().languageIconSelected]}>
          <Text style={[styles().languageGlyph, selected && styles().languageGlyphSelected]}>
            {LANGUAGE_GLYPHS[code]}
          </Text>
        </View>
        <View style={styles().languageCopy}>
          <Text translate={false} style={styles().languageName}>{label}</Text>
          <Text translate={false} style={styles().languageSubtitle}>{subtitle}</Text>
        </View>
        <View style={[styles().radio, selected && styles().radioSelected]}>
          {selected ? <Ionicons name="checkmark" size={16} color={colors.white} /> : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function LanguageScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { language, setLanguage, t } = useLanguage();
  const heroHeight = Math.min(250, Math.max(150, height * 0.25));

  const onContinue = async () => {
    await setLanguage(language);
    navigation.navigate('Intro');
  };

  const selectLanguage = (code: LanguageCode) => {
    void setLanguage(code);
    void Haptics.selectionAsync().catch((error: unknown) => {
      console.warn('Language selection haptic failed:', error);
    });
  };

  return (
    <LinearGradient colors={['#F3F7FF', '#FFFFFF']} style={styles().container}>
      <View style={[styles().header, { paddingTop: insets.top + spacing.sm }]}>
        <YellaRideLogo style={styles().logo} />
      </View>

      <ScrollView
        style={styles().scroll}
        contentContainerStyle={styles().scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles().hero, { height: heroHeight }]}>
          <LanguageChoiceIllustration />
        </View>
        <Text style={styles().title}>{t('Choose your language')}</Text>
        <Text style={styles().sub}>{t('You can change this later in Settings')}</Text>

        <View style={styles().languageList}>
          {languageOptions.map((option) => (
            <LanguageCard
              key={option.code}
              code={option.code}
              label={option.label}
              subtitle={option.subtitle}
              selected={language === option.code}
              onSelect={() => selectLanguage(option.code)}
            />
          ))}
        </View>
      </ScrollView>

      <View style={[styles().footer, { paddingBottom: Math.max(insets.bottom, spacing.sm) + spacing.sm }]}>
        <Pressable
          style={styles().continuePressable}
          onPress={() => { void onContinue(); }}
          accessibilityRole="button"
          accessibilityLabel={t('Continue')}
        >
          <LinearGradient
            colors={['#0A5BD8', '#0047B8']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles().continueButton}
          >
            <Text style={styles().continueText}>{t('Continue')}</Text>
            <Ionicons name="arrow-forward" size={21} color={colors.white} />
          </LinearGradient>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs, minHeight: 66 },
  logo: { alignSelf: 'flex-start' },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  hero: { width: '100%', maxWidth: 480, alignSelf: 'center', marginBottom: spacing.xs },
  title: { color: '#0F1A3A', fontSize: 28, lineHeight: 35, fontWeight: '800', textAlign: 'center' },
  sub: { color: '#6B7280', fontSize: 16, lineHeight: 22, textAlign: 'center', marginTop: spacing.xs },
  languageList: { gap: spacing.sm, marginTop: spacing.lg },
  languageCard: {
    minHeight: 80, borderRadius: radius.cardLarge, borderWidth: 1,
    shadowColor: '#0F1A3A', shadowOpacity: 0.06, shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 }, elevation: 2,
    backgroundColor: '#FFFFFF', borderColor: '#D5DCEB',
  },
  languageCardSelected: { backgroundColor: '#EAF1FD', borderColor: '#0050C8', borderWidth: 2 },
  cardPressable: { minHeight: 78, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
  languageIcon: {
    width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#EAF1FD',
  },
  languageIconSelected: { backgroundColor: '#0050C8' },
  languageGlyph: {
    color: '#0050C8', fontSize: 25, lineHeight: 34, fontWeight: '800',
    textAlign: 'center', includeFontPadding: true,
  },
  languageGlyphSelected: { color: colors.white },
  languageCopy: { flex: 1, minWidth: 0, marginLeft: spacing.md },
  languageName: { color: '#0F1A3A', fontSize: 19, lineHeight: 26, fontWeight: '800' },
  languageSubtitle: { color: '#6B7280', fontSize: 14, lineHeight: 20, marginTop: 1 },
  radio: {
    width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#9AA4B2',
    alignItems: 'center', justifyContent: 'center', marginLeft: spacing.sm,
  },
  radioSelected: { backgroundColor: '#0050C8', borderColor: '#0050C8' },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, backgroundColor: '#FFFFFF' },
  continuePressable: { borderRadius: radius.pill, overflow: 'hidden' },
  continueButton: {
    minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: spacing.sm, borderRadius: radius.pill,
  },
  continueText: { color: colors.white, fontSize: 17, fontWeight: '800' },
}));
