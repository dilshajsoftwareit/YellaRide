import { KycStatus, ScheduledRide } from '../types';
import { formatPaise } from './format';
import { formatIstTime12h } from './istDate';

export type OnlineBlockReasonCode =
  | 'no_connectivity'
  | 'kyc_pending'
  | 'training_incomplete'
  | 'offline_blocked'
  | 'dues_blocked'
  | 'scheduled_ride_imminent';

export interface OnlineAvailabilityInput {
  isOffline: boolean;
  kycStatus?: KycStatus;
  trainingCompleted?: boolean;
  kycComplianceBlocked?: boolean;
  kycComplianceReason?: string;
  walletMode?: string;
  duesPaise: number;
  duesHardLimitPaise: number;
  imminentScheduledRide?: ScheduledRide | null;
}

export interface OnlineAvailabilityResult {
  canGoOnline: boolean;
  canReceiveRides: boolean;
  reasonCode: OnlineBlockReasonCode | null;
  reasonTitle?: string;
  reasonMessage?: string;
  fixActionLabel?: string;
  fixTarget?: 'reconnect' | 'kyc' | 'training' | 'pay_dues' | 'scheduled_ride';
  scheduledRideId?: string;
}

export function evaluateDriverOnlineAvailability(
  input: OnlineAvailabilityInput,
): OnlineAvailabilityResult {
  if (input.isOffline) {
    return {
      canGoOnline: false,
      canReceiveRides: false,
      reasonCode: 'no_connectivity',
      reasonTitle: 'No internet connection',
      reasonMessage: 'Connect to mobile data or Wi-Fi to go online and receive ride requests.',
      fixActionLabel: 'Retry connection',
      fixTarget: 'reconnect',
    };
  }

  if (input.kycComplianceBlocked || (input.kycStatus && input.kycStatus !== 'APPROVED') || !input.kycStatus) {
    return {
      canGoOnline: false,
      canReceiveRides: false,
      reasonCode: 'kyc_pending',
      reasonTitle: 'KYC verification required',
      reasonMessage:
        input.kycComplianceReason ??
        'Complete and renew your KYC documents before going online.',
      fixActionLabel: 'Fix KYC / Documents',
      fixTarget: 'kyc',
    };
  }

  if (!input.trainingCompleted) {
    return {
      canGoOnline: false,
      canReceiveRides: false,
      reasonCode: 'training_incomplete',
      reasonTitle: 'Safety training incomplete',
      reasonMessage: 'Finish the short driver safety training module to unlock online rides.',
      fixActionLabel: 'Complete Training',
      fixTarget: 'training',
    };
  }

  if (input.walletMode === 'OFFLINE_BLOCKED') {
    return {
      canGoOnline: false,
      canReceiveRides: false,
      reasonCode: 'offline_blocked',
      reasonTitle: 'Account blocked from rides',
      reasonMessage: `Overdue platform dues (${formatPaise(input.duesPaise)}) have paused ride dispatch. Pay dues to go online.`,
      fixActionLabel: 'Pay Dues Now',
      fixTarget: 'pay_dues',
    };
  }

  if (input.duesPaise >= input.duesHardLimitPaise) {
    return {
      canGoOnline: false,
      canReceiveRides: false,
      reasonCode: 'dues_blocked',
      reasonTitle: 'Dues limit reached',
      reasonMessage: `Pending dues (${formatPaise(input.duesPaise)}) reached the ${formatPaise(input.duesHardLimitPaise)} limit. Pay dues to receive rides.`,
      fixActionLabel: 'Pay Dues Now',
      fixTarget: 'pay_dues',
    };
  }

  if (input.imminentScheduledRide) {
    const pickupTime = formatIstTime12h(input.imminentScheduledRide.pickupAt);
    return {
      canGoOnline: false,
      canReceiveRides: false,
      reasonCode: 'scheduled_ride_imminent',
      reasonTitle: `Scheduled ride at ${pickupTime}`,
      reasonMessage: `You have an accepted scheduled ride at ${pickupTime}. Start heading to pickup instead of accepting random requests.`,
      fixActionLabel: 'Open Scheduled Ride',
      fixTarget: 'scheduled_ride',
      scheduledRideId: input.imminentScheduledRide.id,
    };
  }

  return {
    canGoOnline: true,
    canReceiveRides: true,
    reasonCode: null,
  };
}
