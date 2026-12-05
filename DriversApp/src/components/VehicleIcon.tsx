import React from 'react';
import { View } from 'react-native';
import { Icon, IconName } from './Icon';

export type VehicleIconKind = 'car' | 'bike' | 'auto' | 'plane' | 'van';

const VEHICLE_ICONS: Record<VehicleIconKind, IconName> = {
  car: 'CarFront',
  bike: 'Bike',
  auto: 'CarTaxiFront',
  plane: 'Plane',
  van: 'Caravan',
};

/** Lucide vehicle glyphs with one sizing and accessibility contract across the app. */
export function VehicleIcon({
  kind,
  size = 24,
  color,
  accessibilityLabel,
}: {
  kind: VehicleIconKind;
  size?: number;
  color?: string;
  accessibilityLabel: string;
}) {
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      style={{ minWidth: size, minHeight: size }}
    >
      <Icon name={VEHICLE_ICONS[kind]} size={size} color={color} />
    </View>
  );
}
