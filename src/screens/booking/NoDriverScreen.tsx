import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { notify } from '../../services/notifications';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'NoDriver'>;

export default function NoDriverScreen({ navigation, route }: Props) {
  useAppTheme();
  const { ride, rideId } = route.params;
  const insets = useSafeAreaInsets();

  // In-app notification. Saved once per ride, so "Try again" never fills the list.
  useEffect(() => {
    void notify({
      key: 'no-driver:' + rideId,
      title: '😕 No drivers found',
      body: 'All drivers nearby are busy. Try again, or schedule your ride for later.',
      target: { type: 'book' },
    });
  }, [rideId]);

  return (
    <View style={[styles().container, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles().center}>
        <View style={styles().iconCircle}>
          <Ionicons name="car-outline" size={72} color={colors.power} />
        </View>
        <Text style={styles().title}>No drivers found</Text>
        <Text style={styles().text}>
          All drivers nearby are busy right now. Try again, or pick a different vehicle.
        </Text>
      </View>

      <Pressable style={styles().primary} onPress={() => navigation.replace('Searching', { ride, rideId })}>
        <Text style={styles().primaryText}>Try again</Text>
      </Pressable>
      <Pressable
        style={styles().secondary}
        onPress={() =>
          navigation.popTo('RideSelection', { destination: ride.destination, rider: ride.rider })
        }
      >
        <Text style={styles().secondaryText}>Choose another vehicle</Text>
      </Pressable>
      <Pressable
        style={styles().link}
        onPress={() =>
          navigation.popTo('RideSelection', {
            destination: ride.destination,
            pickupPick: { ...ride.pickup, name: ride.pickupName ?? 'Current location' },
            rider: ride.rider,
            later: true,
          })
        }
      >
        <Text style={styles().linkText}>Schedule for later</Text>
      </Pressable>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, padding: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  iconCircle: {
    width: 160, height: 160, borderRadius: 80, backgroundColor: colors.powerLight,
    alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg,
  },
  title: { fontSize: 26, fontWeight: '700', color: colors.ink },
  text: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 10, paddingHorizontal: spacing.md },
  primary: { backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  primaryText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  secondary: {
    marginTop: spacing.sm, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.power,
    paddingVertical: 14, alignItems: 'center',
  },
  secondaryText: { color: colors.power, fontSize: 16, fontWeight: '700' },
  link: { marginTop: spacing.sm, paddingVertical: 12, alignItems: 'center' },
  linkText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
}));