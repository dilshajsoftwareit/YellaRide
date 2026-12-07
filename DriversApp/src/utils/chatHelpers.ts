import { RideStatus, ScheduledRideStatus } from '../types';

export type ActiveChatStage = 'to_pickup' | 'arrived' | 'on_trip' | 'ended';

export type QuickReplyKey =
  | 'onMyWay'
  | 'runningLate'
  | 'haveArrived'
  | 'shareLocation'
  | 'waitingAtPickup'
  | 'stuckInTraffic'
  | 'pleaseCallMe';

const IST_OFFSET_MS = 330 * 60 * 1000;

export function getChatStage(
  status?: RideStatus,
  scheduledStatus?: ScheduledRideStatus,
): ActiveChatStage {
  if (status === RideStatus.ACCEPTED || scheduledStatus === 'EN_ROUTE') return 'to_pickup';
  if (status === RideStatus.ARRIVED || scheduledStatus === 'ARRIVED') return 'arrived';
  if (status === RideStatus.STARTED || scheduledStatus === 'STARTED') return 'on_trip';
  return 'ended';
}

export function isChatReadOnly(
  activeRide: { id: string; status: RideStatus } | null | undefined,
  rideId: string,
  scheduledRide?: { id: string; status: ScheduledRideStatus } | null,
): boolean {
  if (scheduledRide && scheduledRide.id === rideId) {
    return (
      scheduledRide.status !== 'EN_ROUTE' &&
      scheduledRide.status !== 'ARRIVED' &&
      scheduledRide.status !== 'STARTED'
    );
  }
  if (!activeRide || activeRide.id !== rideId) return true;
  return (
    activeRide.status !== RideStatus.ACCEPTED &&
    activeRide.status !== RideStatus.ARRIVED &&
    activeRide.status !== RideStatus.STARTED
  );
}

export function getQuickReplyKeysForStage(stage: ActiveChatStage): QuickReplyKey[] {
  if (stage === 'to_pickup') {
    return ['onMyWay', 'runningLate', 'shareLocation', 'stuckInTraffic', 'pleaseCallMe'];
  }
  if (stage === 'arrived') {
    return ['haveArrived', 'waitingAtPickup', 'shareLocation', 'pleaseCallMe'];
  }
  if (stage === 'on_trip') {
    return ['onMyWay', 'stuckInTraffic', 'pleaseCallMe'];
  }
  return [];
}

/**
 * Formats an ISO timestamp strictly in IST (Asia/Kolkata, +05:30), HH:mm AM/PM.
 */
export function formatIstTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const hours24 = ist.getUTCHours();
  const minutes = String(ist.getUTCMinutes()).padStart(2, '0');
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${minutes} ${period}`;
}
