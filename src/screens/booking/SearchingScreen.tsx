import { localizedAlert } from '../../i18n/Localized';
import {
  LocalizedText as Text,
  LocalizedPressable as Pressable
} from '../../i18n/Localized';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { cancelRide, findDriver } from '../../services/rides';
import { colors, spacing, radius } from '../../theme/colors';
import { themedStyles } from '../../theme/runtime';

type Props = NativeStackScreenProps<RootStackParamList, 'Searching'>;

export default function SearchingScreen({ navigation, route }: Props) {
  useAppTheme();
  const { ride, rideId } = route.params;
  const insets = useSafeAreaInsets();
  const cancelled = useRef(false);

  const [pulse, setPulse] = useState(100);
  const [widened, setWidened] = useState(false);

  // Pulse: the circle grows, then restarts.
  useEffect(() => {
    const id = setInterval(() => setPulse((r) => (r >= 700 ? 100 : r + 40)), 100);
    return () => clearInterval(id);
  }, []);

  // Look for a driver.
  useEffect(() => {
    cancelled.current = false;
    const widenTimer = setTimeout(() => setWidened(true), 4000);

    findDriver(ride)
      .then((driver) => {
        if (cancelled.current) return;
        if (driver) navigation.replace('DriverAssigned', { ride, rideId, driver });
        else navigation.replace('NoDriver', { ride, rideId });
      })
      .catch(() => {
        if (!cancelled.current) navigation.replace('NoDriver', { ride, rideId });
      });

    return () => {
      cancelled.current = true;
      clearTimeout(widenTimer);
    };
  }, []);

  const onCancel = () => {
    localizedAlert('Cancel search?', 'Stop looking for a driver?', [
      { text: 'Keep searching', style: 'cancel' },
      {
        text: 'Cancel ride',
        style: 'destructive',
        onPress: async () => {
          cancelled.current = true;
          await cancelRide(rideId);
          navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
        },
      },
    ]);
  };

  const v = ride.vehicle;

  return (
    <View style={styles().container}>
      <MapView
        style={StyleSheet.absoluteFill}
        userInterfaceStyle={colors.scheme}
        initialRegion={{
          latitude: ride.pickup.latitude - 0.003,
          longitude: ride.pickup.longitude,
          latitudeDelta: 0.025,
          longitudeDelta: 0.025,
        }}
      >
        <Circle
          center={ride.pickup}
          radius={pulse}
          fillColor="rgba(0,87,255,0.15)"
          strokeColor="rgba(0,87,255,0.4)"
        />
        <Marker coordinate={ride.pickup} title="Pickup" pinColor="green" />
      </MapView>

      <View style={[styles().sheet, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles().handle} />
        <View style={styles().statusRow}>
          <ActivityIndicator color={colors.power} />
          <View style={styles().statusText}>
            <Text style={styles().title}>Finding your driver...</Text>
            <Text style={styles().muted}>
              {widened ? 'Widening the search area' : 'Contacting drivers near you'}
            </Text>
          </View>
        </View>

        <View style={styles().summary}>
          <Text style={styles().summaryTop} numberOfLines={1} translate={false}>
            {v.name} {'\u00B7'} {'\u20B9'}{v.fare} {'\u00B7'} {ride.paymentMethod}
          </Text>
          <Text style={styles().muted} numberOfLines={1} translate={false}>To {ride.destination.name}</Text>
        </View>

        <Pressable style={styles().cancel} onPress={onCancel}>
          <Text style={styles().cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.powerLight },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: spacing.md,
    paddingTop: spacing.sm, elevation: 14,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: spacing.md },
  statusRow: { flexDirection: 'row', alignItems: 'center' },
  statusText: { marginLeft: spacing.md },
  title: { fontSize: 18, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 13, color: colors.muted, marginTop: 2 },
  summary: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.card, backgroundColor: colors.powerLight },
  summaryTop: { fontSize: 15, fontWeight: '700', color: colors.ink },
  cancel: {
    marginTop: spacing.md, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.danger,
    paddingVertical: 14, alignItems: 'center',
  },
  cancelText: { color: colors.danger, fontSize: 16, fontWeight: '700' },
}));