import { Alert, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LocalizedPressable as Pressable } from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { colors } from '../../theme/colors';
import type { RootStackParamList } from '../../navigation/types';

type Props = {
  /** Route to open when there is no previous screen. Default: Main (Home). */
  fallback?: keyof Pick<RootStackParamList, 'Main' | 'Login' | 'Language' | 'Intro'>;
  /** If set, ask before leaving (live ride, payment, unsaved data). */
  confirmMessage?: string;
  onPress?: () => void;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

export default function AppBackButton({ fallback = 'Main', confirmMessage, onPress, color, style }: Props) {
  useAppTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const leave = () => {
    if (onPress) return onPress();
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.reset({ index: 0, routes: [{ name: fallback }] });
  };

  const handle = () => {
    if (!confirmMessage) return leave();
    Alert.alert('Leave this screen?', confirmMessage, [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', onPress: leave },
    ]);
  };

  return (
    <Pressable
      style={[styles.back, style]}
      onPress={handle}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Go back"
    >
      <Ionicons name="arrow-back" size={24} color={color ?? colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});