import { NavigatorScreenParams } from '@react-navigation/native';

import { DocumentType, ExpenseCategory, Ride, SystemBlockType } from '../types';

export type AuthStackParamList = {
  Welcome: undefined;
  Language: { nextRoute?: 'Welcome' | 'Login' | 'Register' } | undefined;
  Login: undefined;
  Register: undefined;
  OTP: { mobile: string; flow: 'login' | 'register' };
  Terms: undefined;
};

export type OnboardingStackParamList = {
  Permissions: undefined;
  DocumentCapture: { docType: DocumentType; isReupload?: boolean };
  Selfie: { afterCapture?: 'AadhaarVerification' | 'KycReviewSubmit' } | undefined;
  Training: undefined;
  KycHub: undefined;
  PersonalInformation: undefined;
  AadhaarVerification: { isReupload: true; identityType?: 'PAN' | 'AADHAAR';chooseIdentity?:boolean } | undefined;
  DrivingLicenseVerification: { isReupload: true } | undefined;
  VehicleInformation: { isReupload: true; photosOnly?: boolean;vehicleDocument?:'VEHICLE'|'PHOTOS'|'FITNESS'|'INSURANCE'|'PUC'|'PERMIT' } | undefined;
  IdentityVerification: { isReupload?: boolean; reuploadDocType?: 'AADHAAR' | 'PAN' | 'DL'; inAccountFlow?: boolean } | undefined;
  AadhaarEntry: { isReupload?: boolean } | undefined;
  AadhaarResult: { isReupload?: boolean; failureReason?: string } | undefined;
  PanEntry: { isReupload?: boolean } | undefined;
  PanResult: { isReupload?: boolean; failureReason?: string } | undefined;
  DrivingLicenceEntry: { isReupload?: boolean } | undefined;
  DrivingLicenceResult: { isReupload?: boolean; failureReason?: string } | undefined;
  VehicleDetails: { isReupload?: boolean; fromRcTally?: boolean } | undefined;
  RcUpload: { isReupload?: boolean } | undefined;
  RcTally: { isReupload?: boolean } | undefined;
  VehiclePhotos: { isReupload?: boolean } | undefined;
  OptionalVehicleDocuments: undefined;
  KycReviewSubmit: undefined;
  KycStatus: undefined;
  KycReupload: undefined;
  KycApproved: undefined;
};

export type HomeStackParamList = {
  Home: { onlineAction?: 'online' | 'offline' } | undefined;
  OnlineRides: { mode: 'shared' | 'solo' | 'all' } | undefined;
  Notifications: undefined;
  Rewards: undefined;
  Streaks: undefined;
  Offers: undefined;
  Referral: undefined;
  EmergencyContacts: undefined;
  SafetyCentre: undefined;
};

export type RidesStackParamList = {
  Rides: undefined;
  TripDetail: { rideId: string };
};

export type EarningsStackParamList = {
  Earnings: undefined;
  PayoutHistory: undefined;
  WalletHome: undefined;
  WalletOverview: undefined;
  WalletHistory:
    | {
        initialTab?: 'ALL' | 'EARNINGS' | 'PAYMENTS' | 'WITHDRAWALS';
        initialBucket?: 'ALL' | 'WITHDRAWABLE' | 'ON_HOLD' | 'DUES';
        entryId?: string;
      }
    | undefined;
  WalletDuesLimits: undefined;
  WalletAddMoney: { prefillPaise?: number } | undefined;
  WalletPaymentResult: undefined;
  WalletWithdraw: undefined;
  WalletWithdrawalTracker: { withdrawalId: string };
  WalletPayoutMethods: undefined;
  WalletAddPayoutMethod: { initialKind?: 'UPI' | 'BANK' } | undefined;
  WalletVerificationResult: { methodId: string };
  WalletPinManage: { initialMode?: 'create' | 'change' | 'reset' } | undefined;
  WalletStatements: undefined;
  WalletDisputes:
    | {
        entryId?: string;
        reference?: string;
        category?: string;
        openNew?: boolean;
        ticketId?: string;
      }
    | undefined;
  WalletNotifications: undefined;
  ExpensesHome: { fromAccount?: boolean } | undefined;
  AddExpense: { expenseId?: string; presetCategory?: ExpenseCategory } | undefined;
  ExpenseDetail: { expenseId: string };
  ExpenseHistory: undefined;
};

export type AccountStackParamList = EarningsStackParamList & Omit<HomeStackParamList, 'Home' | 'Notifications' | 'OnlineRides'> & {
  Account: undefined;
  PaymentQr: undefined;
  Legal: { section: 'terms' | 'privacy' };
  EditProfile: undefined;
  Subscription: undefined;
  DigitalId: undefined;
  MyDocuments: undefined;
  ChangeVehicle: undefined;
  Ratings: undefined;
  Performance: undefined;
  DriverRanking: undefined;
  Support: undefined;
  TicketDetail: { ticketId: string };
  Settings: undefined;
  About: undefined;
  SystemStatesPreview: undefined;
  AadhaarVerification: { isReupload: true; identityType?: 'PAN' | 'AADHAAR';chooseIdentity?:boolean };
  DrivingLicenseVerification: { isReupload: true };
  IdentityVerification: { isReupload?: boolean; inAccountFlow?: boolean; reuploadDocType?: 'AADHAAR' | 'PAN' | 'DL' } | undefined;
  AadhaarEntry: { isReupload?: boolean; inAccountFlow?: boolean } | undefined;
  AadhaarResult:
    { isReupload?: boolean; failureReason?: string; inAccountFlow?: boolean } | undefined;
  PanEntry: { isReupload?: boolean; inAccountFlow?: boolean } | undefined;
  PanResult: { isReupload?: boolean; failureReason?: string; inAccountFlow?: boolean } | undefined;
  DrivingLicenceEntry: { isReupload?: boolean; inAccountFlow?: boolean } | undefined;
  DrivingLicenceResult:
    { isReupload?: boolean; failureReason?: string; inAccountFlow?: boolean } | undefined;
  VehicleInformation: { isReupload: true; photosOnly?: boolean;vehicleDocument?:'VEHICLE'|'PHOTOS'|'FITNESS'|'INSURANCE'|'PUC'|'PERMIT' };
  VehicleDetails:
    { isReupload?: boolean; fromRcTally?: boolean; inAccountFlow?: boolean } | undefined;
  RcUpload: { isReupload?: boolean; inAccountFlow?: boolean } | undefined;
  RcTally: { isReupload?: boolean; inAccountFlow?: boolean } | undefined;
  VehiclePhotos: { isReupload?: boolean; inAccountFlow?: boolean } | undefined;
};

export type ScheduledStackParamList = {
  ScheduledRides: undefined;
  ScheduledRideDetail: {
    rideId: string;
    fromPostPayment?: boolean;
    fromNotification?: boolean;
  };
  Chat: { rideId: string; riderName: string };
  Call: { riderName: string; riderPhone: string };
};

export type MainTabsParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList>;
  RidesTab: NavigatorScreenParams<RidesStackParamList>;
  ScheduledTab: NavigatorScreenParams<ScheduledStackParamList>;
  EarningsTab: NavigatorScreenParams<EarningsStackParamList>;
  AccountTab: NavigatorScreenParams<AccountStackParamList>;
};

export type RideOverlayStackParamList = {
  NavigateToPickup: undefined;
  Arrived: undefined;
  VerifyRide: undefined;
  ActiveTrip: undefined;
  TripCompleted: undefined;
  Payment: undefined;
  Cancelled: { ride: Ride };
  Chat: { rideId: string; riderName: string };
  Call: { riderName: string; riderPhone: string };
};

export type RootStackParamList = {
  Splash: undefined;
  Auth: NavigatorScreenParams<AuthStackParamList>;
  Onboarding: NavigatorScreenParams<OnboardingStackParamList>;
  Main: NavigatorScreenParams<MainTabsParamList>;
  RideFlow: NavigatorScreenParams<RideOverlayStackParamList>;
  SOS: { rideId?: string } | undefined;
  SystemState: { type: Exclude<SystemBlockType, 'none'> };
};
