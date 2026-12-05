import { useAppTheme } from '../../theme/ThemeProvider';
import { LocalizedText as Text, LocalizedPressable as Pressable } from '../../i18n/Localized';
import { View, StyleSheet } from 'react-native';
import { useLanguage } from '../../i18n/LanguageProvider';
import { languageOptions } from '../../i18n/catalog';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Language'>;

export default function LanguageScreen({ navigation }: Props) {
  useAppTheme();
  const { language, setLanguage, t } = useLanguage();
  const onContinue = async () => {
    await setLanguage(language);
    navigation.navigate('Intro');
  };

  return (
    <View style={styles().container}>
      <Text style={styles().title}>{t('Choose your language')}</Text>
      <Text style={styles().sub}>{t('You can change this later in Settings')}</Text>
      {languageOptions.map((option) => {
        const active = language === option.code;
        return (
          <Pressable
            key={option.code}
            onPress={() => { void setLanguage(option.code); }}
            style={[styles().card, active && styles().cardActive]}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${option.label}, ${option.subtitle}`}
          >
            <Text translate={false} style={[styles().label, active && styles().labelActive]}>{option.label}</Text>
            <Text translate={false} style={styles().cardSub}>{option.subtitle}</Text>
          </Pressable>
        );
      })}
      <Pressable style={styles().button} onPress={onContinue} accessibilityRole="button">
        <Text style={styles().buttonText}>{t('Continue')}</Text>
      </Pressable>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: spacing.lg, paddingTop: 90 },
  title: { fontSize: 26, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 14, color: colors.muted, marginTop: 6, marginBottom: spacing.lg },
  card: { borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.card, padding: spacing.md, marginBottom: spacing.md },
  cardActive: { borderColor: colors.power, backgroundColor: colors.powerLight },
  label: { fontSize: 20, fontWeight: '600', color: colors.ink },
  labelActive: { color: colors.power },
  cardSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  button: { marginTop: 'auto', marginBottom: spacing.xl, backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));
