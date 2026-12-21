import type { VehicleIllustrationName } from '../types/vehicleIllustration';

// Mock data. Later rates will come from the Java pricing service.
export type Vehicle = {
  id: string;
  name: string;
  subtitle: string;
  icon: 'motorbike' | 'rickshaw' | 'car';
  illustration: VehicleIllustrationName;
  seats: number;
  base: number;
  perKm: number;
  etaMin: number;
};

export const vehicles: Vehicle[] = [
  { id: 'bike', name: 'Bike', subtitle: 'Quick and affordable', icon: 'motorbike', illustration: 'bike', seats: 1, base: 20, perKm: 7, etaMin: 3 },
  { id: 'auto-lite', name: 'Auto Lite', subtitle: 'Budget auto', icon: 'rickshaw', illustration: 'auto', seats: 3, base: 25, perKm: 10, etaMin: 4 },
  { id: 'auto', name: 'Auto', subtitle: 'Hassle-free auto rides', icon: 'rickshaw', illustration: 'auto', seats: 3, base: 30, perKm: 12, etaMin: 3 },
  { id: 'cab', name: 'Cab Economy', subtitle: 'Comfortable hatchback', icon: 'car', illustration: 'cab-economy', seats: 4, base: 50, perKm: 16, etaMin: 5 },
];