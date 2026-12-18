import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect } from 'react';
import { View, StyleSheet, Image, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { notify } from '../../services/notifications';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'NoDriver'>;

// Page colour in dark theme (same as the top edge of footer-wave-dark.png).
const DARK_BG: [string, string, string] = ['#0E121B', '#0E121B', '#0E121B'];

// Same footer picture as the other screens.
const footerImage = require('../../../assets/plan/footer-wave.png');
const footerImageDark = require('../../../assets/plan/footer-wave-dark.png');

export default function NoDriverScreen({ navigation, route }: Props) {
  useAppTheme();
  const { ride, rideId } = route.params;
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const footerH = Math.round(screenW * 0.30);     // visible footer height (above the system bar)
  const footerImgH = Math.round(screenW / 1.988); // footer-wave.png is 815x410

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
    <LinearGradient
      colors={colors.scheme === 'dark' ? DARK_BG : ['#DCEAFF', '#EEF4FF', '#FFFFFF']}
      locations={[0, 0.45, 1]}
      style={[styles().container, { paddingTop: insets.top, paddingBottom: footerH + insets.bottom + spacing.sm }]}
    >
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

      {/* Footer picture */}
      <View style={[styles().footerWrap, { height: footerH + insets.bottom }]} pointerEvents="none">
        <Image
          source={colors.scheme === 'dark' ? footerImageDark : footerImage}
          style={[styles().footerImage, { width: screenW, height: footerImgH }]}
          resizeMode="cover"
        />
      </View>
    </LinearGradient>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, padding: spacing.lg },
  footerWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  footerImage: { position: 'absolute', left: 0, bottom: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  iconCircle: {
    width: 160, height: 160, borderRadius: 80, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg,
    elevation: 3, shadowColor: '#1F3A6B', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
  },
  title: { fontSize: 26, fontWeight: '800', color: colors.ink },
  text: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 10, paddingHorizontal: spacing.md },
  primary: { backgroundColor: colors.power, borderRadius: radius.button, paddingVertical: 16, alignItems: 'center' },
  primaryText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  secondary: {
    marginTop: spacing.sm, borderRadius: radius.button, backgroundColor: colors.surface,
    paddingVertical: 14, alignItems: 'center',
    elevation: 2, shadowColor: '#1F3A6B', shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  secondaryText: { color: colors.power, fontSize: 16, fontWeight: '700' },
  link: { marginTop: spacing.sm, paddingVertical: 12, alignItems: 'center' },
  linkText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
}));