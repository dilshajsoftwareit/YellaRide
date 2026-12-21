import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useLanguage } from '../../i18n/LanguageProvider';
import { languageOptions } from '../../i18n/catalog';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import HomeButton from '../../components/HomeButton';
import { colors, spacing, radius } from '../../theme/colors';
import PlanFooter from '../../components/ui/PlanFooter';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'LanguageSettings'>;

export default function LanguageSettingsScreen({ navigation }: Props) {
  useAppTheme();
  const insets = useSafeAreaInsets();
  const { language, setLanguage } = useLanguage();

  return (
    <View style={[styles().container, { paddingTop: insets.top }]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Language</Text>
        <HomeButton />
      </View>

      <View style={styles().content}>
        {languageOptions.map((l) => {
          const active = language === l.code;
          return (
            <Pressable key={l.code} style={[styles().card, active && styles().cardActive]} onPress={() => { void setLanguage(l.code); }} accessibilityRole="radio" accessibilityState={{ selected: active }} accessibilityLabel={`${l.label}, ${l.subtitle}`}>
              <View style={{ flex: 1 }}>
                <Text translate={false} style={[styles().label, active && { color: colors.power }]}>{l.label}</Text>
                <Text translate={false} style={styles().sub}>{l.subtitle}</Text>
              </View>
              {active && <Ionicons name="checkmark-circle" size={26} color={colors.power} />}
            </Pressable>
          );
        })}
        <Text style={styles().note}>
          Select a language to update the app right away.
        </Text>
      </View>
      <PlanFooter style={{ marginTop: 'auto' }} />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '700', color: colors.ink, marginLeft: 4 },
  content: { padding: spacing.lg },
  card: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: colors.border,
    borderRadius: radius.card, padding: spacing.md, marginBottom: spacing.md,
  },
  cardActive: { borderColor: colors.power, backgroundColor: colors.powerLight },
  label: { fontSize: 20, fontWeight: '600', color: colors.ink },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  note: { fontSize: 13, color: colors.muted, marginTop: spacing.sm },
}));