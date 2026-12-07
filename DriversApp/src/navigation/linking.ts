import { LinkingOptions } from '@react-navigation/native';
import * as Linking from 'expo-linking';

import { RootStackParamList } from './types';

export const navigationLinking: LinkingOptions<RootStackParamList> = {
  prefixes: [Linking.createURL('/'), 'yellaride://'],
  config: {
    screens: {
      Splash: 'splash',
      Auth: {
        screens: {
          Welcome: 'welcome',
          Language: 'language',
          Login: 'login',
          Register: 'register',
          OTP: 'otp',
          Terms: 'terms',
        },
      },
      Onboarding: {
        screens: {
          KycHub: 'onboarding/kyc',
          IdentityVerification: 'onboarding/kyc/digilocker',
          AadhaarEntry: 'onboarding/kyc/aadhaar',
          AadhaarOtp: 'onboarding/kyc/aadhaar-otp',
          AadhaarResult: 'onboarding/kyc/aadhaar-result',
          PanEntry: 'onboarding/kyc/pan',
          PanResult: 'onboarding/kyc/pan-result',
          DrivingLicenceEntry: 'onboarding/kyc/dl',
          DrivingLicenceResult: 'onboarding/kyc/dl-result',
          VehicleDetails: 'onboarding/kyc/vehicle',
          RcUpload: 'onboarding/kyc/rc-upload',
          RcTally: 'onboarding/kyc/rc-tally',
          VehiclePhotos: 'onboarding/kyc/photos',
          KycReviewSubmit: 'onboarding/kyc/review',
          KycStatus: 'onboarding/kyc/status',
          KycReupload: 'onboarding/kyc/reupload',
          KycApproved: 'onboarding/kyc/approved',
          Permissions: 'onboarding/permissions',
          DocumentCapture: 'onboarding/capture/:docType',
          Selfie: 'onboarding/selfie',
          Training: 'onboarding/training',
        },
      },
      Main: {
        screens: {
          HomeTab: {
            initialRouteName: 'Home',
            screens: {
              Home: 'home',
              OnlineRides: 'online-rides',
              Notifications: 'notifications',
              Rewards: 'rewards',
              Streaks: 'streaks',
              Offers: 'offers',
              Referral: 'referral',
              EmergencyContacts: 'safety/contacts',
              SafetyCentre: 'safety',
            },
          },
          RidesTab: {
            initialRouteName: 'Rides',
            screens: {
              Rides: 'rides',
              TripDetail: 'rides/:rideId',
            },
          },
          ScheduledTab: {
            initialRouteName: 'ScheduledRides',
            screens: {
              ScheduledRides: 'scheduled',
              ScheduledRideDetail: 'scheduled/:rideId',
            },
          },
          EarningsTab: {
            initialRouteName: 'Earnings',
            screens: {
              Earnings: 'earnings',
              PayoutHistory: 'wallet/payouts',
              WalletHome: 'wallet',
              WalletHistory: 'wallet/history',
              WalletDuesLimits: 'wallet/dues',
              WalletAddMoney: 'wallet/add-money',
              WalletPaymentResult: 'wallet/payment-result',
              WalletWithdraw: 'wallet/withdraw',
              WalletWithdrawalTracker: 'wallet/withdrawal/:withdrawalId',
              WalletPayoutMethods: 'wallet/payout-methods',
              WalletAddPayoutMethod: 'wallet/payout-methods/add',
              WalletVerificationResult: 'wallet/payout-methods/verify/:methodId',
              WalletPinManage: 'wallet/pin',
              WalletStatements: 'wallet/statements',
              WalletDisputes: 'wallet/disputes',
              WalletNotifications: 'wallet/notifications',
              ExpensesHome: 'expenses',
              AddExpense: 'expenses/add',
              ExpenseDetail: 'expenses/:expenseId',
              ExpenseHistory: 'expenses/history',
            },
          },
          AccountTab: {
            initialRouteName: 'Account',
            screens: {
              Account: 'account',
              EditProfile: 'account/edit-profile',
              Subscription: 'account/subscription',
              DigitalId: 'account/digital-id',
              MyDocuments: 'account/documents',
              ChangeVehicle: 'account/change-vehicle',
              Ratings: 'account/ratings',
              Support: 'account/support',
              TicketDetail: 'account/support/:ticketId',
              Settings: 'account/settings',
              About: 'account/about',
              SystemStatesPreview: 'account/system-preview',
            },
          },
        },
      },
      SOS: 'sos',
      SystemState: 'system/:type',
    },
  },
};
