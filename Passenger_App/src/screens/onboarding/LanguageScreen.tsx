import { PageGradient } from '../../theme/AppBackground';
import { useAppTheme } from '../../theme/ThemeProvider';
import { LocalizedText as Text, LocalizedPressable as Pressable } from '../../i18n/Localized';
import { Animated, useWindowDimensions, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageProvider';
import { languageOptions, type LanguageCode } from '../../i18n/catalog';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { colors, spacing } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';


type Props = NativeStackScreenProps<RootStackParamList, 'Language'>;

const LANGUAGE_GLYPHS: Record<LanguageCode, string> = {
  en: 'A',
  te: 'అ',
  hi: 'अ',
};

const navy = '#0B1F3A';

function LanguageHero({ size }: { size: number }) {
  return (
    <View style={[styles().hero, { width: size, height: size }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles().middleRing}>
        <View style={styles().innerRing}>
          <Ionicons name="globe-outline" size={Math.round(size * 0.46)} color={colors.primary} />
        </View>
      </View>
      {languageOptions.map(({ code }) => (
        <View key={code} style={[styles().bubble, styles()[code]]}>
          <Text translate={false} allowFontScaling={false} style={styles().bubbleText}>{LANGUAGE_GLYPHS[code]}</Text>
        </View>
      ))}
    </View>
  );
}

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
  const [highlight] = useState(() => new Animated.Value(selected ? 1 : 0));
  useEffect(() => {
    const fade = Animated.timing(highlight, {
      toValue: selected ? 1 : 0, duration: 150, useNativeDriver: true,
    });
    fade.start();
    return () => fade.stop();
  }, [highlight, selected]);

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
      { transform: [{ scale }] },
    ]}>
      <Animated.View pointerEvents="none" style={[styles().highlight, { opacity: highlight }]} />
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
          <Text translate={false} allowFontScaling={false} style={[styles().languageGlyph, selected && styles().languageGlyphSelected]}>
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
  const { height, fontScale } = useWindowDimensions();
  const available = (height - insets.top - insets.bottom) / Math.max(1, fontScale);
  const heroSize = available < 580 ? 0 : available < 720 ? 100 : 140;
  const { language, setLanguage, t } = useLanguage();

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
    <PageGradient colors={[colors.primarySoft, '#FFFFFF']} style={[styles().container, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <View style={[styles().header, { paddingTop: insets.top + spacing.md }]}>
        <Ionicons name="location-sharp" size={30} color="#FFC107" />
        <Text translate={false} style={styles().logo} numberOfLines={1} adjustsFontSizeToFit>YellaRide</Text>
      </View>

      <ScrollView automaticallyAdjustKeyboardInsets
        style={styles().scroll}
        contentContainerStyle={styles().scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {heroSize > 0 && <LanguageHero size={heroSize} />}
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

      <View style={[styles().footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable
          style={styles().continueButton}
          onPress={() => { void onContinue(); }}
          accessibilityRole="button"
          accessibilityLabel={t('Continue')}
        >
          <Text style={styles().continueText}>{t('Continue')}</Text>
          <Ionicons name="arrow-forward" size={21} color={colors.white} />
        </Pressable>
      </View>
    </PageGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, gap: 4 },
  logo: { flexShrink: 1, color: navy, fontSize: 22, fontWeight: '800' },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 24 },
  hero: {
    alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginBottom: 16,
    backgroundColor: colors.primarySoft, borderRadius: 70, borderColor: colors.primaryDisabled, borderWidth: 1,
  },
  middleRing: {
    width: '80%', height: '80%', borderRadius: 60, backgroundColor: colors.primaryDisabled,
    alignItems: 'center', justifyContent: 'center',
  },
  innerRing: {
    width: '76%', height: '76%', borderRadius: 48, backgroundColor: colors.primaryGradient[1],
    alignItems: 'center', justifyContent: 'center',
  },
  bubble: {
    position: 'absolute', width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center', elevation: 3,
    shadowColor: '#163C78', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 3 },
  },
  en: { top: 0, left: 0 },
  te: { right: -4, top: '16%' },
  hi: { bottom: 0, left: '12%' },
  bubbleText: { color: colors.primary, fontWeight: '700', fontSize: 17, includeFontPadding: true },
  title: { color: navy, fontSize: 26, fontWeight: '700', textAlign: 'center' },
  sub: { color: '#596879', fontSize: 15, textAlign: 'center', marginTop: 8 },
  languageList: { gap: 12, marginTop: 24 },
  languageCard: {
    borderRadius: 20, backgroundColor: '#FFFFFF', borderColor: '#D5DCEB', borderWidth: 1,
    shadowColor: '#163C78', shadowOpacity: 0.08, shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }, elevation: 2,
  },
  highlight: {
    position: 'absolute', left: -1, top: -1, right: -1, bottom: -1,
    borderRadius: 20, borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.primarySoft,
  },
  cardPressable: {
    minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 16,
    paddingHorizontal: 15, paddingVertical: 12,
  },
  languageIcon: {
    width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  languageIconSelected: { backgroundColor: colors.primary },
  languageGlyph: { color: colors.primary, fontSize: 25, fontWeight: '700', textAlign: 'center', includeFontPadding: true },
  languageGlyphSelected: { color: colors.white },
  languageCopy: { flex: 1, minWidth: 0 },
  languageName: { color: navy, fontSize: 18, fontWeight: '700', includeFontPadding: true },
  languageSubtitle: { color: '#596879', fontSize: 13, marginTop: 2 },
  radio: {
    width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#9AA4B2',
    alignItems: 'center', justifyContent: 'center',
  },
  radioSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  footer: { paddingHorizontal: 16, paddingTop: 8 },
  continueButton: {
    minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 16, paddingVertical: 8, gap: 8, borderRadius: 16, backgroundColor: colors.primary,
  },
  continueText: { flexShrink: 1, textAlign: 'center', color: colors.white, fontSize: 17, fontWeight: '700' },
}));
