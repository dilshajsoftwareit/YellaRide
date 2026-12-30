import {
  AppLanguage,
  AppNotification,
  AuthTokens,
  BankAccount,
  ChatMessage,
  CoinState,
  Document,
  DocumentType,
  Driver,
  EmergencyContact,
  KycStatus,
  Offer,
  PaymentMethod,
  Payout,
  ReferralRecord,
  Reward,
  Ride,
  RideMode,
  SharedRide,
  Streak,
  StreakState,
  Ticket,
  Vehicle,
  WalletTx,
} from '../../types';
export type ContactRequest = { field: 'email' | 'mobile'; value: string } & (
  { step: 'start' } | { step: 'current' | 'new'; challengeId: string; otp: string }
);
export type ContactResult = { challengeId: string } | { verified: true };

export interface RegisterPayload {
  name: string;
  mobile: string;
  email?: string;
  city: string;
  language: AppLanguage;
  referralCodeUsed?: string;
}

export interface AuthVerifyResult {
  tokens: AuthTokens;
  driver: Driver;
  isNewUser: boolean;
}

export interface AuthService {
  changeContact(request: ContactRequest, driver: Driver): Promise<ContactResult>;
  sendOtp(mobile: string): Promise<{ requestId: string }>;
  verifyOtp(mobile: string, otp: string): Promise<AuthVerifyResult>;
  register(payload: RegisterPayload): Promise<{ requestId: string }>;
  refreshToken(refreshToken: string): Promise<AuthTokens>;
  logout(): Promise<void>;
}

export interface VehicleAssignmentResponse {
  driverId: string;
  vehicleId: string;
  assignedAt: string;
}

export interface BankUpdateResponse {
  maskedAccountNumber?: string | null;
  maskedUpiId?: string | null;
  verified?: boolean;
}

export interface TrainingCompletionResponse {
  success: boolean;
  trainingCompleted: boolean;
  completedAt: string;
}

export interface DriverService {
  getProfile(): Promise<Driver>;
  updatePersonalDetails(patch: Partial<Driver>): Promise<Driver>;
  updateVehicle(vehicle: Vehicle): Promise<Vehicle>;
  updateBankAccount(bank: BankAccount): Promise<BankAccount>;
  getDocuments(): Promise<Document[]>;
  uploadDocument(
    type: DocumentType,
    fileUri: string,
    docNumber?: string,
    issuingState?: string,
  ): Promise<Document>;
  sendDocumentOtp(type: DocumentType): Promise<{ maskedMobile?: string } | void>;
  verifyDocumentOtp(type: DocumentType, otp: string): Promise<boolean>;
  uploadSelfie(fileUri: string): Promise<{ selfieUri: string }>;
  submitKycForReview(): Promise<{ kycStatus: KycStatus }>;
  completeTraining(): Promise<TrainingCompletionResponse>;
  setOnlineStatus(online: boolean): Promise<{ isOnline: boolean }>;
}

export interface RideService {
  getRideHistory(): Promise<Ride[]>;
  simulateIncomingRequest(
    vehicleType?: Vehicle['type'],
    options?: { forceMode?: RideMode; commissionDiscountPct?: number; withStops?: boolean },
  ): Promise<Ride>;
  acceptRide(rideId: string): Promise<Ride>;
  declineRide(rideId: string): Promise<void>;
  markArrived(rideId: string): Promise<Ride>;
  verifyAndStartRide(rideId: string, codeOrOtp: string): Promise<Ride>;
  completeRide(rideId: string): Promise<Ride>;
  completeRideStop?(rideId: string, stopId: string, routeRevision: number): Promise<Ride>;
  simulatePassengerStop?(rideId: string): Promise<Ride>;
  confirmPayment(
    rideId: string,
    simulateFailure?: boolean,
    paymentMethodOverride?: PaymentMethod,
  ): Promise<Ride>;
  finalizeRide(rideId: string): Promise<Ride>;
  validateQueuedRide?(rideId: string): Promise<{ valid: boolean; reason?: string }>;
  registerScheduledActiveRide?(ride: Ride): Promise<Ride>;
  syncSharedRideState?(rideId: string, sharedRide: SharedRide): Promise<Ride>;
  rateRider(
    rideId: string,
    rating: number,
    tags: string[],
    comment?: string,
    keepForSettlement?: boolean,
  ): Promise<Ride>;
  cancelRide(rideId: string, reason: string, isNoShow?: boolean): Promise<Ride>;
}

export interface WalletService {
  getWalletSummary(): Promise<{ balance: number; transactions: WalletTx[]; payouts: Payout[] }>;
  addFunds(
    amount: number,
    methodLabel: string,
  ): Promise<{ balance: number; transaction: WalletTx }>;
  withdrawFunds(
    amount: number,
    destination: string,
  ): Promise<{ payout: Payout; transaction: WalletTx }>;
}

export interface RewardsService {
  getRewardsData(): Promise<{
    streak: Streak;
    offers: Offer[];
    rewards: Reward[];
    referrals: ReferralRecord[];
  }>;
  getStreakState(): Promise<StreakState>;
  getCoinLedger(): Promise<CoinState>;
  setStreakOptIn(optedIn: boolean): Promise<StreakState>;
}

export interface SafetyService {
  triggerSos(
    rideId: string | undefined,
    coords: { latitude: number; longitude: number },
  ): Promise<{ incidentId: string }>;
  shareLiveTrip(rideId: string): Promise<{ shareUrl: string }>;
  getEmergencyContacts(): Promise<EmergencyContact[]>;
  saveEmergencyContact(contact: EmergencyContact): Promise<EmergencyContact[]>;
  deleteEmergencyContact(contactId: string): Promise<EmergencyContact[]>;
  reportSafetyIssue(subject: string, description: string): Promise<{ reportId: string }>;
}

export interface SupportService {
  getTickets(): Promise<Ticket[]>;
  createTicket(subject: string, category: string, message: string): Promise<Ticket>;
  replyTicket(ticketId: string, text: string): Promise<Ticket>;
}

export interface ChatService {
  getMessages(rideId: string): Promise<ChatMessage[]>;
  sendMessage(rideId: string, text: string): Promise<ChatMessage>;
}

export interface NotificationServiceApi {
  getNotifications(): Promise<AppNotification[]>;
  markAsRead(notificationId: string): Promise<void>;
}

export interface BackendAdapter {
  mode: 'mock' | 'real';
  auth: AuthService;
  driver: DriverService;
  rides: RideService;
  wallet: WalletService;
  rewards: RewardsService;
  safety: SafetyService;
  support: SupportService;
  chat: ChatService;
  notifications: NotificationServiceApi;
}
