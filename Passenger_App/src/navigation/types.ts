import type { NavigatorScreenParams } from '@react-navigation/native';
import type { GameId } from '../games/registry';
import type { Place } from '../data/places';
import type { RideRequest, Driver } from '../types/ride';
import type { Parcel } from '../services/parcels';
import type { ParcelDraft } from '../types/parcelDraft';
import type { IntercityLocation } from '../data/intercityLocations';

export type RootStackParamList = {
  Splash: undefined;
  Language: undefined;
  Intro: undefined;
  Login: { createAccount?: boolean } | undefined;
  WelcomeBack: undefined;
  Otp: { method: 'phone' | 'email'; value: string; welcomeBack?: boolean };
  ProfileSetup: undefined;
  Permissions: undefined;
  NotificationPermissions: undefined;
  Main: NavigatorScreenParams<MainTabParamList> | undefined;
  MyRating: undefined;
  Search: {
    later?: boolean;
    vehicleId?: string;
    initialField?: 'pickup' | 'drop';
    destination?: Place;
    mapSelection?: { field: 'pickup' | 'destination'; place: Place };
  } | undefined;
  RideSelection: {
    destination: Place;
    pickupPick?: {
      latitude: number;
      longitude: number;
      name: string;
      address?: string;
      source?: 'gps' | 'map' | 'search' | 'saved';
    };
    vehicleId?: string;
    rider?: { id: string; name: string; phone: string } | null;
    later?: boolean;
  };
  AddStops: undefined;
  PickupCheck: { ride: RideRequest };
  MapPin: {
    start: { latitude: number; longitude: number };
    destination?: Place;
    fromScheduleTab?: boolean;
    target?: 'search' | 'parcel' | 'parcelStep' | 'ride-stop';
    stopIndex?: number;
    field?: 'pickup' | 'destination' | 'delivery';
    parcelDraft?: ParcelDraft;
  };
  BookingConfirm: { ride: RideRequest };
  Searching: { ride: RideRequest; rideId: string };
  NoDriver: { ride: RideRequest; rideId: string };
  DriverAssigned: { ride: RideRequest; rideId: string; driver: Driver };
  LiveTracking: { ride: RideRequest; rideId: string; driver: Driver };
  ShareTrip: { ride: RideRequest; rideId: string; driver: Driver };
  CancelRide: {
    ride: RideRequest;
    rideId: string;
    feeApplies: boolean;
    // 'searching' = no driver yet, 'assigned' = driver on the way or arrived (default).
    stage?: 'searching' | 'assigned';
  };
  TripSummary: { ride: RideRequest; rideId: string; driver: Driver };
  Rating: { ride: RideRequest; rideId: string; driver: Driver };
  ParcelBooking: { draft?: ParcelDraft; mapSelection?: { field: 'pickup' | 'delivery'; place: Place } } | undefined;
  ParcelPartyDetails: { field: 'pickup' | 'delivery'; draft: ParcelDraft; returnTo?: 'ParcelBooking' | 'ParcelReview'; mapSelection?: { field: 'pickup' | 'delivery'; place: Place } };
  ParcelDetails: { draft: ParcelDraft; returnTo?: 'ParcelReview' };
  ParcelVehicle: { draft: ParcelDraft };
  ParcelReview: { draft: ParcelDraft };
  ParcelSchedule: undefined;
  ParcelAddress: { field: 'pickup' | 'delivery'; initialText?: string; initialPlace?: Place };
  ParcelTracking: { parcel: Parcel };
  ParcelDelivery: { parcel: Parcel; waitCharge: number };
  ParcelCancel: { parcel?: Parcel; stage: 'review' | 'finding' | 'assigned' | 'arrived'; waitCharge?: number };
  ParcelPayment: { parcel: Parcel; waitCharge: number };
  ParcelRating: { parcel: Parcel; total: number };
  Intercity: { openPickupTimeSheet?: boolean } | undefined;
  ReserveForLater: {
    pickup: IntercityLocation;
    destination: IntercityLocation;
    tripType: 'one-way' | 'round-trip';
    savedReservation?: {
      reservedDate: string | null;
      reservedTime: string | null;
      returnDate: string | null;
    };
  };
  SharedAuto: undefined;
  EditProfile: undefined;
  LanguageSettings: undefined;
  Accessibility: undefined;
  SavedPlaces: undefined;
  PaymentOptions: { fare: number };
  Offers: { fare: number };
  Help: undefined;
  HelpTopic: { topicId: string };
  RaiseTicket: { categoryId?: string; withRide?: boolean };
  Tickets: undefined;
  Payments: undefined;
  Wallet: undefined;
  WalletTransactions: undefined;
  Passbook: undefined;
  Settings: undefined;
  YellaCoins: undefined;
  YellaCoinTransactions: undefined;
  MyRides: { tab?: 'upcoming'; filter?: 'parcel' } | undefined;
  RideDetails: { id: string };
  Safety: undefined;
  EmergencyContacts: undefined;
  ReferEarn: undefined;
  YellaGames: { ride: string } | undefined;
  YellaGame: { gameId: GameId; attempt?: import('../games/rewards').Attempt };
  MyRewards: undefined;
  RewardProgress: undefined;
  Notifications: undefined;
  SosActive: { ride?: RideRequest; rideId?: string; driver?: Driver; auto?: boolean } | undefined;
  Chat: { rideId: string; driver: Driver };
};

export type MainTabParamList = {
  Ride: undefined;
  'Schedule Ride': RootStackParamList['Search'];
  Travel: undefined;
  'My Rides': RootStackParamList['MyRides'];
  Profile: undefined;
};