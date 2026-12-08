import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { askNotificationPermission } from '../../services/reminders';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Permissions'>;

export default function PermissionsScreen({ navigation }: Props) {
  useAppTheme();
  const goHome = () => navigation.reset({ index: 0, routes: [{ name: 'Main' }] });

  const onAllow = async () => {
    try {
      await Location.requestForegroundPermissionsAsync();
    } catch (e) {
      // Ignore. The app still opens and offers a manual pin later.
    }
    // Needed for pickup reminders. If it is refused, reminders still show inside the app.
    await askNotificationPermission();
    goHome();
  };

  return (
    <View style={styles().container}>
      <View style={styles().center}>
        <View style={styles().iconCircle}>
          <Ionicons name="location" size={72} color={colors.power} />
        </View>
        <Text style={styles().title}>Allow location access</Text>
        <Text style={styles().text}>
          YellaRide uses your location to find your pickup point and nearby drivers.
          You can also choose a pickup point on the map yourself.
        </Text>
        <Text style={styles().text}>
          We will also ask to send notifications, so we can remind you before your scheduled pickups.
        </Text>
      </View>

      <Pressable style={styles().button} onPress={onAllow}>
        <Text style={styles().buttonText}>Allow</Text>
      </Pressable>
      <Pressable style={styles().later} onPress={goHome}>
        <Text style={styles().laterText}>Not now</Text>
      </Pressable>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: spacing.lg },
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
  title: { fontSize: 26, fontWeight: '700', color: colors.ink },
  text: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 10, paddingHorizontal: spacing.md, lineHeight: 22 },
  button: {
    backgroundColor: colors.power,
    borderRadius: radius.button,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  later: { alignItems: 'center', paddingVertical: spacing.md, marginBottom: spacing.lg },
  laterText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
}));