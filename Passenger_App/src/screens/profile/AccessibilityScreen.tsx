import { usePageStyle } from '../../theme/AppBackground';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useEffect, useState } from 'react';
import { View, StyleSheet, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Accessibility'>;

export default function AccessibilityScreen({ navigation }: Props) {
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const [largeText, setLargeText] = useState(false);
  const [senior, setSenior] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('a11yLargeText').then((v) => setLargeText(v === 'true'));
    AsyncStorage.getItem('a11ySenior').then((v) => setSenior(v === 'true'));
  }, []);

  const onLarge = async (v: boolean) => {
    setLargeText(v);
    await AsyncStorage.setItem('a11yLargeText', String(v));
  };
  const onSenior = async (v: boolean) => {
    setSenior(v);
    await AsyncStorage.setItem('a11ySenior', String(v));
  };

  return (
    <View style={[styles().container, { paddingTop: insets.top }, pageStyle]}>
      <View style={styles().header}>
        <Pressable style={styles().back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles().headerTitle}>Accessibility</Text>
      </View>

      <View style={styles().content}>
        <View style={styles().row}>
          <View style={{ flex: 1 }}>
            <Text style={styles().title}>Large text</Text>
            <Text style={styles().sub}>Bigger letters across the app</Text>
          </View>
          <Switch value={largeText} onValueChange={onLarge} trackColor={{ true: colors.power, false: colors.border }} thumbColor={colors.white} />
        </View>
        <View style={styles().row}>
          <View style={{ flex: 1 }}>
            <Text style={styles().title}>Senior mode</Text>
            <Text style={styles().sub}>Simpler screens with bigger buttons</Text>
          </View>
          <Switch value={senior} onValueChange={onSenior} trackColor={{ true: colors.power, false: colors.border }} thumbColor={colors.white} />
        </View>
        <Text style={styles().note}>
          Your choices are saved. They take effect on every screen when the app theme is connected to them in a later step.
        </Text>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { padding: 10 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: colors.ink, marginLeft: 4 },
  content: { padding: spacing.lg },
  row: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md, marginBottom: spacing.md,
    borderRadius: radius.card, backgroundColor: colors.powerLight,
  },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  note: { fontSize: 13, color: colors.muted, marginTop: spacing.sm },
}));