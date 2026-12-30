import { StateCreator } from 'zustand';

import {
  AppLanguage,
  AppNotification,
  AuthTokens,
  BankAccount,
  BillingCycle,
  ChatMessage,
  CoinState,
  Document,
  DocumentType,
  Driver,
  DriverExpense,
  EmergencyContact,
  KycAttemptRecord,
  KycAuditLogEntry,
  KycDocumentRecord,
  KycDocumentType,
  KycDrafts,
  KycProfile,
  KycStatus,
  KycVehicleDetails,
  ManualKycDraft,
  NavigationAppOption,
  PaidSubscriptionTierId,
  PaymentMethod,
  PermissionState,
  PreviewRideDetails,
  QueuedAction,
  QueuedRide,
  RcOcrData,
  RcTallyResult,
  Ride,
  ScheduledReleaseReason,
  ScheduledRide,
  SharedJoinOffer,
  StreakMilestone,
  StreakState,
  SubscriptionRecord,
  SystemBlockType,
  ThemeMode,
  VahanRecord,
  Vehicle,
  VehiclePhotoAngle,
  VehiclePhotoEntry,
} from '../types';
import {
  AadhaarInitResult,
  AadhaarVerifyOtpResult,
  DigiLockerBundleResult,
  DigiLockerBundleScenario,
  DigiLockerCallbackResult,
  DlVerifyResult,
  PanVerifyResult,
} from '../services/kyc/types';
import { ExpiryFieldKey, OngoingKycEvaluation } from '../services/kyc/ongoingKycMonitor';
import { ScheduledServerEvent } from '../services/scheduling/types';
import { ScheduledConflictResult } from '../utils/scheduledRideStateMachine';
import { RegisterPayload } from '../services/api/types';
import { DigitalIdTokenPayload } from '../services/identity/types';
import { DriverCoords } from '../services/location/locationService';
import { StreakMonthSummary } from '../services/streaks/types';

export interface ToastMessage {
  id: string;
  text: string;
  variant: 'info' | 'success' | 'warning' | 'danger';
}

export interface AuthSlice {
  isAuthenticated: boolean;
  isHydrated: boolean;
  tokens: AuthTokens | null;
  pendingMobile: string;
  pendingRegister: RegisterPayload | null;
  setPendingMobile: (mobile: string) => void;
  setPendingRegister: (payload: RegisterPayload | null) => void;
  sendOtp: (mobile: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  verifyOtp: (mobile: string, otp: string, deferAuthentication?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  completeRegistration: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

export interface DriverSlice {
  driver: Driver | null;
  documents: Document[];
  permissions: PermissionState;
  coords: DriverCoords;
  notifications: AppNotification[];
  dismissedNotificationIds: string[];
  emergencyContacts: EmergencyContact[];
  digitalIdCache: { token: DigitalIdTokenPayload; lastUpdatedAt: string } | null;
  updatePermissions: (patch: Partial<PermissionState>) => void;
  setCoords: (coords: DriverCoords) => void;
  updatePersonalDetails: (patch: Partial<Driver>) => Promise<void>;
  updateDriverProfile: (patch: {
    name: string;
    email?: string;
    emergencyContactPhone?: string;
    language: AppLanguage;
  }) => Promise<void>;
  changeContact: (
    request: import('../services/api/types').ContactRequest,
  ) => Promise<import('../services/api/types').ContactResult>;
  updateVehicle: (vehicle: Vehicle) => Promise<void>;
  updateBankAccount: (bank: BankAccount) => Promise<void>;
  uploadDocument: (
    type: DocumentType,
    fileUri: string,
    docNumber?: string,
    issuingState?: string,
  ) => Promise<void>;
  sendDocumentOtp: (type: DocumentType) => Promise<{ maskedMobile?: string } | void>;
  verifyDocumentOtp: (type: DocumentType, otp: string) => Promise<boolean>;
  uploadSelfie: (fileUri: string) => Promise<void>;
  submitProfilePhoto: (input: {
    uri: string;
    width?: number;
    height?: number;
    exifStripped?: boolean;
  }) => Promise<{ ok: boolean; unavailable?: boolean; reason?: string }>;
  submitKyc: () => Promise<void>;
  refreshDigitalId: (nowMs?: number) => Promise<{ ok: boolean; errorReason?: string }>;
  simulateKycDecision: (status: KycStatus, reason?: string) => void;
  simulateDocumentExpired: (docType: DocumentType) => void;
  completeTraining: () => Promise<void>;
  setOnline: (
    online: boolean,
    options?: { confirmCancelQueued?: boolean },
  ) => Promise<{ ok: boolean; reason?: string }>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  dismissNotification: (id: string) => void;
  loadEmergencyContacts: () => Promise<void>;
  saveEmergencyContact: (contact: EmergencyContact) => Promise<void>;
  deleteEmergencyContact: (id: string) => Promise<void>;
}

export interface QueuedRideRequest {
  ride: Ride;
  expiresAt: number;
}

export interface TripRewardSummary {
  streakDayRecorded: boolean;
  currentStreak: number;
  kmAdded: number;
  coinsEarned: number;
}

export interface TripSlice {
  incomingRide: Ride | null;
  incomingRequests: QueuedRideRequest[];
  requestsSeenToday: number;
  lastOfferAtMs: number | null;
  lastAcceptedAtMs: number | null;
  lastDeclinedAtMs: number | null;
  activeRide: Ride | null;
  nextRide: QueuedRide | null;
  nextRideNotice: string | null;
  queuedPreviewRide: PreviewRideDetails | null;
  rideHistory: Ride[];
  chatMessages: ChatMessage[];
  unreadChatCount: number;
  nextRideChatMessages: ChatMessage[];
  nextRideUnreadChatCount: number;
  promotedFromRideIds: string[];
  riderTyping: boolean;
  archivedChatsByRideId: Record<string, ChatMessage[]>;
  todayEarnings: number;
  todayTripsCount: number;
  streakState: StreakState;
  streakMonthsCache: Record<string, StreakMonthSummary>;
  celebratedMilestonesByMonth: Record<string, number[]>;
  claimedMilestonesByMonth: Record<string, number[]>;
  coinState: CoinState;
  lastTripRewardSummary: TripRewardSummary | null;
  queuePreviewRide: (ride: PreviewRideDetails) => boolean;
  clearQueuedPreviewRide: () => void;
  clearNextRideNotice: () => void;
  receiveNextRideChatMessage: (message: ChatMessage) => void;
  markNextRideCancelled: (reason?: string, rideId?: string) => void;
  cancelNextRide: (reason?: string) => Promise<void>;
  advanceAfterPayment: () => Promise<{
    outcome: 'PROMOTED' | 'CANCELLED_TO_HOME' | 'PROMPT_SCHEDULED' | 'HOME' | 'BLOCKED_UNPAID';
    finalizedRide: Ride | null;
    promotedRide: Ride | null;
    scheduledRide?: ScheduledRide | null;
    reasonMessage?: string;
  }>;
  loadRideHistory: () => Promise<void>;
  refreshStreaks: () => Promise<void>;
  fetchStreakMonth: (
    yearMonth: string,
    options?: { force?: boolean; simulateError?: boolean; nowMs?: number },
  ) => Promise<StreakMonthSummary>;
  celebrateAndClaimMilestone: (
    yearMonth: string,
    milestone: StreakMilestone,
  ) => { celebratedNow: boolean; bonusCredited: boolean; bonusPaise: number };
  setStreakOptIn: (optedIn: boolean) => Promise<void>;
  triggerSimulatedRequest: (options?: {
    forceMode?: 'solo' | 'shared';
    manualDemo?: boolean;
    withStops?: boolean;
  }) => Promise<Ride | null>;
  triggerSimulatedSharedRequest: (options?: { manualDemo?: boolean }) => Promise<Ride | null>;
  setIncomingRide: (ride: Ride | null) => void;
  receiveRideStopUpdate: (update: Partial<Ride> & { id: string }) => void;
  completeRideStop: (stopId: string) => Promise<void>;
  simulatePassengerStop: () => Promise<void>;
  acceptIncomingRide: (rideId?: string) => Promise<Ride | null>;
  declineIncomingRide: (missed?: boolean, rideId?: string) => Promise<void>;
  markArrived: () => Promise<void>;
  verifyAndStartRide: (codeOrOtp: string) => Promise<boolean>;
  verifySharedPickup: (passengerId: string, otp: string) => Promise<boolean>;
  dropSharedPassenger: (passengerId: string) => Promise<void>;
  cancelSharedPassenger: (passengerId: string, isNoShow: boolean, reason?: string) => Promise<void>;
  triggerSharedJoinOffer: () => void;
  receiveSharedJoinOffer: (offer: SharedJoinOffer) => void;
  respondSharedJoinOffer: (accept: boolean) => Promise<void>;
  confirmSharedPassengerPayment: (
    passengerId: string,
    method: PaymentMethod,
    status?: import('../types').PaymentStatus,
  ) => Promise<void>;
  setSoloPassengerPayment: (paid: boolean, method: PaymentMethod) => Promise<void>;
  completeTrip: () => Promise<void>;
  confirmPayment: (
    simulateFailure?: boolean,
    paymentMethodOverride?: import('../types').PaymentMethod,
  ) => Promise<boolean>;
  finishCompletedRide: () => Promise<Ride | null>;
  rateRider: (
    rating: number,
    tags: string[],
    comment?: string,
    keepForSettlement?: boolean,
  ) => Promise<void>;
  cancelActiveRide: (reason: string, isNoShow?: boolean) => Promise<Ride | null>;
  clearActiveRide: () => void;
  loadChat: (rideId: string) => Promise<void>;
  sendChat: (
    rideId: string,
    text: string,
    options?: { simulateFailure?: boolean },
  ) => Promise<void>;
  retryChatMessage: (rideId: string, messageId: string) => Promise<void>;
  flushQueuedChatMessages: (rideId?: string) => Promise<void>;
  markChatRead: () => void;
}

export interface SettingsSlice {
  language: AppLanguage;
  themeMode: ThemeMode;
  navigationApp: NavigationAppOption;
  notificationsEnabled: boolean;
  acceptSharedRides: boolean;
  isOffline: boolean;
  gpsEnabled: boolean;
  systemBlock: SystemBlockType;
  queuedActions: QueuedAction[];
  faqFeedback: Record<string, 'helpful' | 'not_helpful'>;
  toast: ToastMessage | null;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  setFaqFeedback: (faqId: string, vote: 'helpful' | 'not_helpful') => void;
  setThemeMode: (mode: ThemeMode) => void;
  setNavigationApp: (app: NavigationAppOption) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setAcceptSharedRides: (enabled: boolean) => void;
  setOffline: (offline: boolean) => void;
  setGpsEnabled: (enabled: boolean) => void;
  setSystemBlock: (block: SystemBlockType) => void;
  enqueueAction: (action: Omit<QueuedAction, 'id' | 'createdAt'>) => void;
  flushQueuedActions: () => Promise<void>;
  showToast: (text: string, variant?: ToastMessage['variant']) => void;
  clearToast: () => void;
}

export interface KycSlice {
  kycProfile: KycProfile;
  kycDocuments: KycDocumentRecord[];
  kycAttempts: KycAttemptRecord[];
  kycVehicle: KycVehicleDetails | null;
  kycAuditLog: KycAuditLogEntry[];
  kycDrafts: KycDrafts;
  rcOcrResult: RcOcrData | null;
  vahanResult: VahanRecord | null;
  rcTallyResult: RcTallyResult | null;
  vehiclePhotos: VehiclePhotoEntry[];
  kycReminderLog: Record<string, string>;
  coDriverOnlineMock: boolean;
  initKycForDriver: (driverId: string, preApproved?: boolean) => void;
  resetKycState: () => void;
  saveKycDraft: (patch: Partial<KycDrafts>) => void;
  saveManualKycDraft: (patch: Partial<ManualKycDraft>) => void;
  submitManualKycApplication: (

  ) => Promise<{
    overallStatus: 'UNDER_REVIEW' | 'AUTO_APPROVED' | 'APPROVED';
    submittedAt: string;
  }>;
  startAadhaarOtp: (input: {
    aadhaarNumber: string;
    name: string;
    consent: boolean;
  }) => Promise<AadhaarInitResult>;
  verifyAadhaarOtp: (input: {
    otp: string;
    enteredName?: string;
    isReupload?: boolean;
  }) => Promise<{ result: AadhaarVerifyOtpResult; document: KycDocumentRecord }>;
  verifyPanManual: (input: {
    panNumber: string;
    name: string;
    dob: string;
    isReupload?: boolean;
  }) => Promise<{ result: PanVerifyResult; document: KycDocumentRecord }>;
  verifyDlManual: (input: {
    dlNumber: string;
    dob: string;
    name: string;
    isReupload?: boolean;
  }) => Promise<{ result: DlVerifyResult; document: KycDocumentRecord }>;
  submitManualIdentityDocuments: (input: {
    name: string;
    dob: string;
    aadhaarNumber: string;
    panNumber: string;
    dlNumber: string;
    addressSummary?: string;
    aadhaarFrontUri: string;
    aadhaarBackUri: string;
    panFrontUri: string;
    dlFrontUri: string;
    dlBackUri: string;
    consent: boolean;
    isReupload?: boolean;
  }) => Promise<{
    result: import('../services/kyc/types').ManualIdentityUploadResult;
    documents: KycDocumentRecord[];
  }>;
  fetchDocViaDigiLocker: (input: {
    docType: KycDocumentType;
    approved: boolean;
    mockScenario?: 'valid' | 'name_mismatch' | 'expired' | 'blacklisted';
    isReupload?: boolean;
  }) => Promise<{ callback: DigiLockerCallbackResult; document?: KycDocumentRecord }>;
  verifyIdentityBundleViaDigiLocker: (input: {
    maskedIdentifier?: string;
    approved: boolean;
    scenario?: DigiLockerBundleScenario;
    isReupload?: boolean;
  }) => Promise<{ bundle: DigiLockerBundleResult }>;
  saveKycVehicleDetails: (
    vehicle: Omit<KycVehicleDetails, 'driver_id'>,
  ) => Promise<KycVehicleDetails>;
  processRcUpload: (input: { frontUri: string; backUri?: string }) => Promise<RcOcrData>;
  updateRcOcrDraft: (patch: Partial<RcOcrData>) => void;
  runRcTally: (isReupload?: boolean) => Promise<{ vahan: VahanRecord; tally: RcTallyResult }>;
  captureAndVerifyVehiclePhoto: (input: {
    angle: VehiclePhotoAngle;
    photoUri: string;
  }) => Promise<VehiclePhotoEntry>;
  submitKycApplication: (declarationAccepted: boolean) => Promise<{
    overallStatus: 'AUTO_APPROVED' | 'UNDER_REVIEW';
    submittedAt: string;
    decidedAt?: string;
    decidedBy?: string;
    reasonSummary?: string;
    riskFlags: string[];
  }>;
  activateApprovedDriver: () => Promise<void>;
  demoApproveKyc: () => Promise<void>;
  markDocumentResubmitted: (
    docType: KycDocumentType,
    uploadedFiles?: { front_uri?: string; back_uri?: string; extra_uri?: string },
    details?: { masked_number: string; expiry_date?: string; issued_date?: string; extracted_data?: Record<string, unknown> },
  ) => Promise<void>;
  resubmitAfterFixes: () => Promise<{
    overallStatus: 'AUTO_APPROVED' | 'UNDER_REVIEW';
    submittedAt: string;
    reasonSummary?: string;
    forcedManualReview: boolean;
  }>;
  runOngoingComplianceCheck: () => Promise<OngoingKycEvaluation>;
  runVahanResync: () => Promise<VahanRecord | null>;
  startVehicleChangeFlow: () => void;
  clearVehiclePhotos: (angle?: VehiclePhotoAngle) => void;
  simulateExpiryForTesting: (field: ExpiryFieldKey, daysLeft: number) => void;
  simulateVahanBlacklist: (blacklisted: boolean) => void;
  setCoDriverOnlineMock: (active: boolean) => void;
  captureManualSelfie: (uri: string) => Promise<string>;
  verifySelfieLiveness: (input: {
    selfieUri: string;
    simulateFailure?: boolean;
  }) => Promise<import('../services/kyc/livenessProvider').LivenessCheckResult>;
}

export interface ScheduledReminderBannerState {
  rideId: string;
  kind: 'accepted' | 't30' | 't10' | 'conflict_t30' | 'conflict_t10';
  pickupAt: string;
  area: string;
}

export interface ScheduledAlertNoticeState {
  rideId: string;
  status: 'CANCELLED_BY_RIDER' | 'REASSIGNED';
  reason: string;
  wasEnRoute: boolean;
}

export interface ScheduledSlice {
  scheduledRides: ScheduledRide[];
  scheduledOffers: ScheduledRide[];
  scheduledLoading: boolean;
  scheduledError: string | null;
  scheduledNotificationIdsByRide: Record<string, string[]>;
  scheduledShownReminderKeys: string[];
  scheduledActiveReminder: ScheduledReminderBannerState | null;
  scheduledAlertNotice: ScheduledAlertNoticeState | null;
  scheduledNotifPermissionDenied: boolean;
  scheduledNotifPermissionDismissed: boolean;
  refreshScheduledOffers: (options?: { simulateError?: boolean }) => Promise<void>;
  acceptScheduledOffer: (
    rideId: string,
    options?: { idempotencyKey?: string; nowMs?: number },
  ) => Promise<{
    ok: boolean;
    ride?: ScheduledRide;
    conflict?: ScheduledConflictResult;
    errorCode?: string;
    errorMessage?: string;
  }>;
  releaseScheduledRide: (
    rideId: string,
    reason: ScheduledReleaseReason,
    note?: string,
    options?: { idempotencyKey?: string },
  ) => Promise<{ ok: boolean; ride?: ScheduledRide; errorMessage?: string }>;
  startHeadingScheduledRide: (rideId: string, nowMs?: number) => Promise<ScheduledRide | null>;
  syncScheduledFromActiveRide: (activeRide: Ride) => void;
  handleScheduledServerEvent: (event: ScheduledServerEvent) => Promise<void>;
  evaluateScheduledRemindersNow: (nowMs?: number) => void;
  dismissScheduledReminder: () => void;
  dismissScheduledAlertNotice: () => void;
  dismissScheduledNotifPermPrompt: () => void;
  recalculateScheduledRemindersOnResume: (nowMs?: number) => Promise<void>;
  resetScheduledState: () => Promise<void>;
}

export interface SubscriptionSlice {
  subscription: SubscriptionRecord;
  subscribeToPlan: (
    tier: PaidSubscriptionTierId,
    billingCycle: BillingCycle,
    nowMs?: number,
  ) => SubscriptionRecord;
  changeSubscriptionPlan: (
    tier: PaidSubscriptionTierId,
    billingCycle: BillingCycle,
    nowMs?: number,
  ) => SubscriptionRecord;
  renewSubscription: (nowMs?: number) => SubscriptionRecord;
  cancelSubscription: () => void;
  syncSubscriptionExpiry: (nowMs?: number) => void;
  simulateSubscriptionExpiringSoon: (nowMs?: number) => void;
  simulateSubscriptionExpired: (nowMs?: number) => void;
}

export interface ExpenseSlice {
  expenses: DriverExpense[];
  expensesLoading: boolean;
  expensesError: string | null;
  expenseDemoForceEmpty: boolean;
  expenseDemoForceError: boolean;
  addExpense: (input: Omit<DriverExpense, 'id' | 'createdAt' | 'updatedAt'>) => DriverExpense;
  updateExpense: (
    id: string,
    patch: Partial<Omit<DriverExpense, 'id' | 'createdAt'>>,
  ) => DriverExpense | null;
  deleteExpense: (id: string) => void;
  resetExpenseHistory: () => void;
  setExpenseDemoFlags: (flags: { empty?: boolean; error?: boolean }) => void;
  retryLoadExpenses: () => void;
}

export type AppStore = AuthSlice &
  DriverSlice &
  TripSlice &
  SettingsSlice &
  KycSlice &
  ScheduledSlice &
  SubscriptionSlice &
  ExpenseSlice;

export type AppSliceCreator<T> = StateCreator<AppStore, [], [], T>;
