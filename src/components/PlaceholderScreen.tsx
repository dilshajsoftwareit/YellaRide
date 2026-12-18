import {
  LocalizedText as Text
} from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { View, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

export default function PlaceholderScreen({ title }: { title: string }) {
  useAppTheme();
  return (
    <View style={styles().container}>
      <Text style={styles().title}>{title}</Text>
      <Text style={styles().sub}>Coming soon</Text>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.powerLight, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '700', color: colors.power },
  sub: { fontSize: 14, color: colors.muted, marginTop: 8 },
}));