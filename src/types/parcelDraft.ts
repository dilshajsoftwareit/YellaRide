import type { Place } from '../data/places';

export type ParcelDraft = {
  pickupType: 'now' | 'scheduled';
  scheduledPickup: { startAt: number; endAt: number; timeZone: string; localDate: string } | null;
  pickup: Place | null;
  pickupBuilding: string;
  senderName: string;
  senderPhone: string;
  senderUsesProfile: boolean;
  delivery: Place | null;
  deliveryBuilding: string;
  receiverName: string;
  receiverPhone: string;
  receiverUsesProfile: boolean;
  type: string;
  weightIndex: number;
  notes: string;
  // Chosen on the vehicle screen.
  vehicleId: ParcelVehicleId;
  payAt: 'pickup' | 'drop';
};

export type ParcelVehicleId = 'bike' | 'scooty' | 'threeWheeler';

export const emptyParcelDraft = (): ParcelDraft => ({
  pickupType: 'now',
  scheduledPickup: null,
  pickup: null,
  pickupBuilding: '',
  senderName: '',
  senderPhone: '',
  senderUsesProfile: false,
  delivery: null,
  deliveryBuilding: '',
  receiverName: '',
  receiverPhone: '',
  receiverUsesProfile: false,
  type: '',
  weightIndex: -1,
  notes: '',
  vehicleId: 'bike',
  payAt: 'pickup',
});