import { Image, StyleSheet, View } from 'react-native';
import type { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';
import type { VehicleIllustrationName } from '../types/vehicleIllustration';

// Real vehicle images (transparent PNG, 512x512).
const illustrations: Record<VehicleIllustrationName, ImageSourcePropType> = {
  'shared-auto': require('../../assets/vehicles/shared-auto.png'),
  'parcel-bike': require('../../assets/vehicles/parcel.png'),
  auto: require('../../assets/vehicles/auto.png'),
  'cab-economy': require('../../assets/vehicles/cab-economy.png'),
  bike: require('../../assets/vehicles/bike.png'),
  'bike-lite': require('../../assets/vehicles/bike-lite.png'),
  'cab-premium': require('../../assets/vehicles/cab-premium.png'),
  'auto-priority': require('../../assets/vehicles/auto-priority.png'),
  travel: require('../../assets/vehicles/travel.png'),
};

// Per-image scale, for pictures that fill more of the frame than the others.
const scales: Partial<Record<VehicleIllustrationName, number>> = {
  'parcel-bike': 0.7,
};

type Props = {
  name: VehicleIllustrationName;
  size?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export default function VehicleIllustration({ name, size, style, accessibilityLabel }: Props) {
  const source = illustrations[name] ?? illustrations['cab-economy'];
  return (
    <View
      style={[size ? { width: size, height: size } : null, style, styles.wrapper]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? name}
    >
      <Image source={source} style={[styles.image, scales[name] ? { transform: [{ scale: scales[name]! }] } : null]} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
});