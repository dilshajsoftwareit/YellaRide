import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';
import type { VehicleIllustrationName } from '../types/vehicleIllustration';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type Service = {
  id: string;
  name: string;
  illustration: VehicleIllustrationName;
  badge?: IconName; // small round badge in the corner
  badgeColor?: string;
  kind: 'ride' | 'shared' | 'parcel' | 'travel';
  available: boolean; // false = greyed tile (later: GET /services?city=)
};

export const services: Service[] = [
  { id: 'shared-auto', name: 'Shared Auto', illustration: 'shared-auto', badge: 'map-marker-path', kind: 'shared', available: true },
  { id: 'parcel', name: 'Parcel', illustration: 'parcel-bike', kind: 'parcel', available: true },
  { id: 'auto', name: 'Auto', illustration: 'auto', kind: 'ride', available: true },
  { id: 'cab', name: 'Cab Economy', illustration: 'cab-economy', kind: 'ride', available: true },
  { id: 'bike', name: 'Bike', illustration: 'bike', kind: 'ride', available: true },
  { id: 'bike-lite', name: 'Bike Lite', illustration: 'bike-lite', badge: 'percent', badgeColor: '#1E8E3E', kind: 'ride', available: false },
  { id: 'cab-premium', name: 'Cab Premium', illustration: 'cab-premium', kind: 'ride', available: false },
  { id: 'auto-priority', name: 'Auto Priority', illustration: 'auto-priority', badge: 'flash', badgeColor: '#1F2A44', kind: 'ride', available: false },
  { id: 'travel', name: 'Travel', illustration: 'travel', kind: 'travel', available: true },
];

export const getService = (id: string) => services.find((s) => s.id === id)!;