import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type Service = {
  id: string;
  name: string;
  icon: IconName;
  tint: string; // colour of the vehicle icon
  badge?: IconName; // small round badge in the corner
  badgeColor?: string;
  kind: 'ride' | 'shared' | 'parcel' | 'travel';
  available: boolean; // false = greyed tile (later: GET /services?city=)
};

export const services: Service[] = [
  { id: 'shared-auto', name: 'Shared Auto', icon: 'rickshaw', tint: '#2E9E4F', badge: 'account-multiple', kind: 'shared', available: true },
  { id: 'parcel', name: 'Parcel on Bike', icon: 'package-variant-closed', tint: '#B9803F', kind: 'parcel', available: true },
  { id: 'auto', name: 'Auto', icon: 'rickshaw', tint: '#2E9E4F', kind: 'ride', available: true },
  { id: 'cab', name: 'Cab Economy', icon: 'car', tint: '#E0A81C', kind: 'ride', available: true },
  { id: 'bike', name: 'Bike', icon: 'motorbike', tint: '#4B5568', kind: 'ride', available: true },
  { id: 'bike-lite', name: 'Bike Lite', icon: 'motorbike', tint: '#4B5568', badge: 'percent', badgeColor: '#1E8E3E', kind: 'ride', available: false },
  { id: 'cab-premium', name: 'Cab Premium', icon: 'car-sports', tint: '#E0A81C', badge: 'star-four-points', badgeColor: '#F5B301', kind: 'ride', available: false },
  { id: 'auto-priority', name: 'Auto Priority', icon: 'rickshaw', tint: '#2E9E4F', badge: 'flash', badgeColor: '#1F2A44', kind: 'ride', available: false },
  { id: 'travel', name: 'Travel', icon: 'bag-suitcase', tint: '#8A94A6', kind: 'travel', available: true },
];

export const getService = (id: string) => services.find((s) => s.id === id)!;