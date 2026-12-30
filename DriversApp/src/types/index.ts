export type AppLanguage = 'en' | 'te' | 'hi';

export type ThemeMode = 'light' | 'dark';

export type NavigationAppOption = 'google_maps' | 'apple_maps' | 'in_app';

export type VehicleType = 'auto' | 'bike' | 'cab';

export type KycStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export type DocumentType = 'licence' | 'rc' | 'aadhaar' | 'pan';

export type DocumentStatus = 'not_uploaded' | 'pending' | 'verified' | 'rejected' | 'expired';

export enum RideStatus {
  REQUESTED = 'REQUESTED',
  ACCEPTED = 'ACCEPTED',
  ARRIVED = 'ARRIVED',
  STARTED = 'STARTED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export type PaymentMethod = 'cash' | 'upi' | 'wallet';

export type PaymentStatus = 'pending' | 'completed' | 'failed';

export interface GeoPoint {
  latitude: number;
  longitude: number;
  address: string;
  landmark?: string;
}

export interface Vehicle {
  id: string;
  type: VehicleType;
  registrationNumber: string;
  model: string;
  color: string;
}

export interface Document {
  id: string;
  type: DocumentType;
  titleKey: string;
  status: DocumentStatus;
  fileUri?: string;
  documentNumber?: string;
  expiryDate?: string;
  rejectionReason?: string;
  updatedAt?: string;
  otpVerified?: boolean;
}

export type DriverGender = 'male' | 'female' | 'other' | 'prefer_not_to_say';

export interface BankAccount {
  mode: 'bank' | 'upi';
  accountHolder?: string;
  accountNumber?: string;
  maskedAccountNumber?: string;
  ifscCode?: string;
  bankName?: string;
  branchName?: string;
  upiId?: string;
  maskedUpiId?: string;
  verified: boolean;
}

export interface Driver {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  city: string;
  language: AppLanguage;
  referralCodeUsed?: string;
  ownReferralCode: string;
  avatarUri?: string;
  pendingAvatarUri?: string;
  avatarStatus?: 'NONE' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  avatarRejectionReason?: string;
  gender?: DriverGender;
  emergencyContactPhone?: string;
  rating: number;
  totalTrips: number;
  acceptanceRate: number;
  onlineHoursToday: number;
  kycStatus: KycStatus;
  kycRejectionReason?: string;
  trainingCompleted: boolean;
  isOnline: boolean;
  isSuspended: boolean;
  suspensionReason?: string;
  vehicle?: Vehicle;
  bankAccount?: BankAccount;
}

export interface RiderInfo {
  id: string;
  name: string;
  rating: number;
  phone: string;
  totalRides: number;
}

export interface FareBreakdown {
  baseFare: number;
  distanceFare: number;
  timeFare: number;
  surgeAmount: number;
  tipAmount: number;
  platformCommission: number;
  gstOnCommission?: number;
  tdsAmount?: number;
  netEarnings: number;
  grossTotal: number;
  grossPaise?: number;
  commissionPaise?: number;
  gstPaise?: number;
  tdsPaise?: number;
  netPaise?: number;
}

export type RideMode = 'solo' | 'shared';

export type SharedVehicleType = 'auto' | 'cab';

export type SharedPassengerStatus = 'WAITING' | 'PICKED' | 'DROPPED' | 'CANCELLED' | 'NO_SHOW';

export interface SharedPassenger {
  id: string;
  name: string;
  rating: number;
  phone?: string;
  seats: number;
  pickup: GeoPoint;
  drop: GeoPoint;
  fareSplitPaise: number;
  commissionPaise: number;
  netPaise: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paidAt?: string;
  otp: string;
  status: SharedPassengerStatus;
  pickedAt?: string;
  droppedAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
}

export type SharedStopType = 'pickup' | 'drop';

export interface SharedStop {
  id: string;
  type: SharedStopType;
  passengerId: string;
  passengerName: string;
  address: string;
  latitude: number;
  longitude: number;
  etaMinutes: number;
  completed: boolean;
  cancelled?: boolean;
}

export interface SharedJoinOffer {
  id: string;
  passenger: Omit<SharedPassenger, 'status' | 'paymentStatus'>;
  detourKm: number;
  detourMinutes: number;
  extraFarePaise: number;
  extraDriverNetPaise: number;
  expiresAt: number;
}

export interface SharedRide {
  id: string;
  vehicleType: SharedVehicleType;
  seatCapacity: 3 | 4;
  seatsFilled: number;
  passengers: SharedPassenger[];
  stops: SharedStop[];
  totalFarePaise: number;
  perPassengerFarePaise: number[];
  driverNetPaise: number;
  commissionPaise: number;
  sharedBonusPaise: number;
  sharedDiscountPercent: number;
  pendingJoinOffer?: SharedJoinOffer | null;
}

/** Ordered intermediate passenger stops, excluding pickup and final drop. */
export interface RideStop extends GeoPoint {
  id: string;
  completedAt?: string;
}

export interface Ride {
  id: string;
  rideMode?: RideMode;
  stops?: RideStop[];
  routeRevision?: number;
  sharedRide?: SharedRide;
  rider: RiderInfo;
  pickup: GeoPoint;
  drop: GeoPoint;
  fare: number;
  fareBreakdown: FareBreakdown;
  distanceKm: number;
  etaMinutes: number;
  status: RideStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paidAt?: string;
  receiptFinalized?: boolean;
  verificationOtp: string;
  qrPayload: string;
  requestedAt: string;
  scheduledRideId?: string;
  scheduledPickupAt?: string;
  scheduledBonusPaise?: number;
  acceptedAt?: string;
  arrivedAt?: string;
  startedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  cancellationFee?: number;
  riderRatingGiven?: number;
  riderFeedbackTags?: string[];
  riderComment?: string;
}

export interface PreviewRideDetails {
  previewOnly: true;
  riderName: string;
  pickup: GeoPoint;
  drop: GeoPoint;
  fare: number;
  distanceKm: number;
  etaMinutes: number;
  rideType: string;
}

export type QueuedRideStatus = 'queued' | 'cancelled' | 'expired';

export interface QueuedRide extends Ride {
  queueStatus: QueuedRideStatus;
  queuedAt: string;
  expiresAt?: number;
  cancelReason?: string;
}

export type ScheduledRideStatus =
  | 'OFFERED'
  | 'ACCEPTED'
  | 'EN_ROUTE'
  | 'ARRIVED'
  | 'STARTED'
  | 'COMPLETED'
  | 'RELEASED'
  | 'CANCELLED_BY_RIDER'
  | 'EXPIRED'
  | 'REASSIGNED';

export type ScheduledRideSource =
  | 'server_broadcast'
  | 'priority_dispatch'
  | 'reassigned_pool';

export type ScheduledReleaseReason =
  | 'vehicle_issue'
  | 'emergency'
  | 'schedule_clash'
  | 'other';

export interface ScheduledRide {
  id: string;
  referenceId: string;
  status: ScheduledRideStatus;
  pickupAt: string;
  pickup: GeoPoint;
  drop: GeoPoint;
  distanceKm: number;
  durationMinutes: number;
  fareEstimatePaise: number;
  fareBreakdown: FareBreakdown;
  bonusPaise?: number;
  paymentMethod: PaymentMethod;
  passengerFirstName: string;
  passengerNotes?: string;
  passengerPhone?: string;
  vehicleType: VehicleType;
  offeredAt: string;
  offerExpiresAt: string;
  acceptedAt?: string;
  enRouteAt?: string;
  arrivedAt?: string;
  startedAt?: string;
  completedAt?: string;
  releasedAt?: string;
  cancelledAt?: string;
  reassignedAt?: string;
  statusReason?: string;
  priority: boolean;
  source: ScheduledRideSource;
  verificationOtp?: string;
  qrPayload?: string;
  finalFarePaise?: number;
}

export type WalletTxType = 'credit' | 'debit';

export interface WalletTx {
  id: string;
  type: WalletTxType;
  category: 'ride_earning' | 'bonus' | 'cancellation_fee' | 'withdrawal' | 'commission' | 'tip' | 'topup';
  title: string;
  subtitle: string;
  amount: number;
  createdAt: string;
  rideId?: string;
}

export type PayoutStatus = 'processing' | 'completed' | 'failed';

export interface Payout {
  id: string;
  amount: number;
  destination: string;
  status: PayoutStatus;
  referenceId: string;
  createdAt: string;
}

export interface Reward {
  id: string;
  title: string;
  description: string;
  points: number;
  amount: number;
  claimed: boolean;
}

export interface Streak {
  currentDays: number;
  targetDays: number;
  todayTrips: number;
  todayGoalTrips: number;
}

export type StreakMilestone = 10 | 20 | 30;

export interface StreakDayRecord {
  date: string;
  ridesCompleted: number;
  qualified: boolean;
  protectedDay?: boolean;
}

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  lastQualifyingDate: string | null;
  nextMilestone: StreakMilestone | null;
  reachedMilestones: StreakMilestone[];
  todayQualified: boolean;
  optedIn: boolean;
  lastExclusionReason?: string;
  lastResetReason?: string;
  history: StreakDayRecord[];
}

export interface CoinLedgerEntry {
  id: string;
  date: string;
  tripId: string;
  km: number;
  coins: number;
}

export interface CoinState {
  eligibleKm: number;
  coinBalance: number;
  ledger: CoinLedgerEntry[];
}

export interface Offer {
  id: string;
  title: string;
  subtitle: string;
  rewardAmount: number;
  progress: number;
  target: number;
  expiresAt: string;
  category: 'peak_hour' | 'weekend' | 'milestone';
}

export interface ReferralRecord {
  id: string;
  friendName: string;
  status: 'joined' | 'completed_trips' | 'paid';
  earnedAmount: number;
  date: string;
}

export interface TicketMessage {
  id: string;
  sender: 'driver' | 'support';
  text: string;
  createdAt: string;
}

export interface Ticket {
  id: string;
  subject: string;
  category: string;
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
}

export interface ChatMessage {
  id: string;
  clientMessageId?: string;
  rideId: string;
  sender: 'driver' | 'rider';
  text: string;
  createdAt: string;
  read: boolean;
  deliveryStatus?: 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  errorMessage?: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  category: 'ride' | 'payout' | 'kyc' | 'promo' | 'safety';
  read: boolean;
  createdAt: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
}

export interface PermissionState {
  locationForeground: 'granted' | 'denied' | 'undetermined' | 'blocked';
  locationBackground: 'granted' | 'denied' | 'undetermined' | 'blocked';
  camera: 'granted' | 'denied' | 'undetermined' | 'blocked';
  notifications: 'granted' | 'denied' | 'undetermined' | 'blocked';
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export type SystemBlockType =
  | 'none'
  | 'no_internet'
  | 'gps_off'
  | 'force_update'
  | 'account_suspended'
  | 'document_expired'
  | 'generic_error';

export interface QueuedAction {
  id: string;
  type: 'GO_OFFLINE' | 'RATE_RIDER' | 'MARK_NOTIFICATION_READ';
  payload: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface HotspotZone {
  id: string;
  name: string;
  multiplier: string;
  xPercent: number;
  yPercent: number;
  latitude: number;
  longitude: number;
}

export type SubscriptionTierId = 'none' | 'silver' | 'gold' | 'diamond';
export type PaidSubscriptionTierId = Exclude<SubscriptionTierId, 'none'>;
export type BillingCycle = 'monthly' | 'yearly';
export type SubscriptionStatus = 'none' | 'active' | 'expired' | 'cancelled';

export interface SubscriptionRecord {
  tier: SubscriptionTierId;
  billingCycle: BillingCycle;
  startedAt: string | null;
  renewsAt: string | null;
  status: SubscriptionStatus;
}

export type ExpenseCategory =
  | 'fuel'
  | 'toll'
  | 'parking'
  | 'maintenance'
  | 'insurance'
  | 'challan'
  | 'emi_rent'
  | 'cleaning'
  | 'phone_data'
  | 'food_tea'
  | 'other';

export type ExpensePaymentMode = 'cash' | 'upi' | 'card' | 'wallet';

export type ExpenseRecurrence = 'none' | 'weekly' | 'monthly';

export type ExpensePeriodKey = 'today' | 'week' | 'month' | 'year' | 'custom';

export interface DriverExpense {
  id: string;
  amountPaise: number;
  category: ExpenseCategory;
  dateKey: string;
  paymentMode: ExpensePaymentMode;
  note?: string;
  receiptUri?: string;
  vehicleType: VehicleType;
  recurring: ExpenseRecurrence;
  createdAt: string;
  updatedAt: string;
}

export * from './kyc';
