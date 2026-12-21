import { NavigationContainerRefWithCurrent } from '@react-navigation/native';

import { navigationRef } from './navigationRef';
import { RootStackParamList } from './types';

export type PostPaymentOutcome =
  | 'PROMOTED'
  | 'CANCELLED_TO_HOME'
  | 'PROMPT_SCHEDULED'
  | 'HOME'
  | 'BLOCKED_UNPAID';

export interface NavigateAfterPaymentInput {
  outcome: PostPaymentOutcome;
  settledRideId?: string | null;
  promotedRideId?: string | null;
  scheduledRideId?: string | null;
  navRef?: NavigationContainerRefWithCurrent<RootStackParamList>;
}

let lastNavigatedSettlementKey: string | null = null;
let lastHandledActiveRideId: string | null = null;

export function resetPostPaymentNavigationGuard(): void {
  lastNavigatedSettlementKey = null;
  lastHandledActiveRideId = null;
}

export function consumeHandledActiveRideId(rideId: string | null): boolean {
  if (!rideId || lastHandledActiveRideId !== rideId) {
    return false;
  }
  lastHandledActiveRideId = null;
  return true;
}

/**
 * Single authoritative post-payment navigation decision helper.
 * Uses navigation.reset so hardware back cannot revisit Ride A's receipt/trip screens.
 */
export function navigateAfterPayment(input: NavigateAfterPaymentInput): boolean {
  const { outcome, settledRideId, promotedRideId } = input;
  if (outcome === 'BLOCKED_UNPAID') {
    return false;
  }

  const ref = input.navRef ?? navigationRef;
  if (!ref || !ref.isReady()) {
    return false;
  }

  if (settledRideId) {
    const key = `${settledRideId}:${outcome}`;
    if (lastNavigatedSettlementKey === key) {
      return false;
    }
    lastNavigatedSettlementKey = key;
  }

  if (outcome === 'PROMOTED') {
    lastHandledActiveRideId = promotedRideId ?? null;
    ref.reset({
      index: 1,
      routes: [
        { name: 'Main', params: { screen: 'HomeTab', params: { screen: 'Home' } } },
        {
          name: 'RideFlow',
          params: { screen: 'NavigateToPickup' },
        },
      ],
    });
    return true;
  }

  if (outcome === 'PROMPT_SCHEDULED' && input.scheduledRideId) {
    lastHandledActiveRideId = null;
    ref.reset({
      index: 0,
      routes: [
        {
          name: 'Main',
          params: {
            screen: 'ScheduledTab',
            params: {
              screen: 'ScheduledRideDetail',
              params: { rideId: input.scheduledRideId, fromPostPayment: true },
            },
          },
        },
      ],
    });
    return true;
  }

  lastHandledActiveRideId = null;
  ref.reset({
    index: 0,
    routes: [
      {
        name: 'Main',
        params: {
          screen: 'HomeTab',
          params: { screen: 'Home' },
        },
      },
    ],
  });
  return true;
}
