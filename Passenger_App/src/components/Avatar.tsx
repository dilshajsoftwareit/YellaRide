import { nameInitial } from '../services/profileRules';
import {
  LocalizedText as Text
} from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { View, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

type Props = { uri?: string; name?: string; size?: number };

export default function Avatar({ uri, name, size = 56 }: Props) {
  useAppTheme();
  const box = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return <Image source={{ uri }} style={[styles().base, box]} />;
  }

  return (
    <View style={[styles().base, styles().fallback, box]}>
      {name ? (
        <Text translate={false} style={[styles().letter, { fontSize: size * 0.42 }]}>{nameInitial(name)}</Text>
      ) : (
        <Ionicons name="person" size={size * 0.5} color={colors.power} />
      )}
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  base: { overflow: 'hidden' },
  fallback: { backgroundColor: colors.powerLight, alignItems: 'center', justifyContent: 'center' },
  letter: { fontWeight: '800', color: colors.power },
}));