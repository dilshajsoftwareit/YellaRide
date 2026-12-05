import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Intro'>;

const slides = [
  { icon: 'shield-checkmark-outline', title: 'Safe rides', text: 'Share your trip with family and use SOS anytime.' },
  { icon: 'cash-outline', title: 'Fair fares', text: 'See the price before you book. No surprises.' },
  { icon: 'chatbubbles-outline', title: 'Local support', text: 'Book and get help in English, Telugu or Hindi.' },
] as const;

export default function IntroScreen({ navigation }: Props) {
  useAppTheme();
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  const isLast = index === slides.length - 1;

  const finish = async () => {
    await AsyncStorage.setItem('onboardingDone', 'true');
    navigation.replace('Login');
  };

  return (
    <View style={styles().container}>
      <Pressable style={styles().skip} onPress={finish}>
        <Text style={styles().skipText}>Skip</Text>
      </Pressable>

      <View style={styles().center}>
        <View style={styles().iconCircle}>
          <Ionicons name={slide.icon} size={72} color={colors.power} />
        </View>
        <Text style={styles().title}>{slide.title}</Text>
        <Text style={styles().text}>{slide.text}</Text>
      </View>

      <View style={styles().dots}>
        {slides.map((_, i) => (
          <View key={i} style={[styles().dot, i === index && styles().dotActive]} />
        ))}
      </View>

      <Pressable style={styles().button} onPress={isLast ? finish : () => setIndex(index + 1)}>
        <Text style={styles().buttonText}>{isLast ? 'Get Started' : 'Next'}</Text>
      </Pressable>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: spacing.lg },
  skip: { alignSelf: 'flex-end', marginTop: 40, padding: spacing.sm },
  skipText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  iconCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: colors.powerLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink },
  text: { fontSize: 16, color: colors.muted, textAlign: 'center', marginTop: 10, paddingHorizontal: spacing.lg },
  dots: { flexDirection: 'row', justifyContent: 'center', marginBottom: spacing.lg },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border, marginHorizontal: 4 },
  dotActive: { width: 24, backgroundColor: colors.power },
  button: {
    marginBottom: spacing.xl,
    backgroundColor: colors.power,
    borderRadius: radius.button,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
}));