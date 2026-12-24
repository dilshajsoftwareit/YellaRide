import { LocalizedPressable as Pressable } from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, spacing } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

// A Home icon for the header of deep screens. It opens Home and clears the screens behind it.
export default function HomeButton({ style }: { style?: StyleProp<ViewStyle> }) {
  useAppTheme();
  const navigation = useNavigation<any>();

  const goHome = () => navigation.reset({ index: 0, routes: [{ name: 'Main' }] });

  return (
    <Pressable
      style={[styles().button, style]}
      onPress={goHome}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Go to Home"
    >
      <Ionicons name="home-outline" size={22} color={colors.ink} />
    </Pressable>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  button: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    marginRight: spacing.xs, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface,
  },
}));