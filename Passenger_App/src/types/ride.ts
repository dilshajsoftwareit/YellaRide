import type { Place } from '../data/places';
import type { Coord } from '../utils/distance';
import type { FareOption } from '../services/fares';

// Visits follow the confirmed stop order, even if two stops have the same place ID.
export type StopVisit = { arrivedAt: number; resumedAt?: number };
export type StopTiming = { startedAt: number; visits: StopVisit[] };

export type RideRequest = {
  pickup: Coord;
  pickupName?: string;
  pickupAddress?: string;
  stops?: Place[];
  destination: Place;
  vehicle: FareOption;
  paymentMethod: string;
  womenPriority: boolean;
  extraLuggage: boolean;
  rider?: { id: string; name: string; phone: string } | null;
  intercity?: {
    tripType: 'one-way' | 'round-trip';
    departureDate: number;
    returnDate?: number;
  };
  stopTiming?: StopTiming;
  waiting?: { seconds: number; charge: number }; // time the driver waited at pickup, and the charge for it
};

export type Driver = {
  id: string;
  name: string;
  rating: number;
  trips: number;
  vehicleModel: string;
  plate: string;
  otp: string;
  etaMin: number;
  start: Coord; // where the driver begins, away from the pickup
  phoneMasked: string;
  phone?: string; // Authorized backend number; masked in UI and never shared with address book.
};