import { SCHEDULED_RIDE_POLICY } from '../../config/policy';
import { i18n } from '../../i18n';
import { AppLanguage, ScheduledRide } from '../../types';
import { formatIstTime12h } from '../../utils/istDate';
import { notificationService } from './notificationService';

export interface ReminderPlanItem {
  offsetMinutes: 0 | 30 | 10;
  identifier: string;
  triggerAtMs: number;
}

/**
 * Extracts only the pickup area (first comma-separated segment) so lock-screen
 * notifications never reveal full street addresses or passenger personal data.
 */
export function getSafePickupAreaLabel(address: string): string {
  const firstPart = address.split(',')[0]?.trim();
  if (!firstPart) return 'Pickup area';
  const words = firstPart.split(/\s+/);
  return words.length > 2 ? words.slice(0, 2).join(' ') : firstPart;
}

export function buildReminderSchedulePlan(
  ride: ScheduledRide,
  nowMs: number = Date.now(),
): ReminderPlanItem[] {
  if (ride.status !== 'ACCEPTED' && ride.status !== 'EN_ROUTE') {
    return [];
  }
  const pickupMs = Date.parse(ride.pickupAt);
  if (!Number.isFinite(pickupMs) || pickupMs <= nowMs) {
    return [];
  }

  const plan: ReminderPlanItem[] = [];
  for (const offset of SCHEDULED_RIDE_POLICY.reminderOffsetsMinutes) {
    if (offset === 0) {
      if (ride.status === 'ACCEPTED') {
        plan.push({
          offsetMinutes: 0,
          identifier: `sched_${ride.id}_accept`,
          triggerAtMs: nowMs + 1000,
        });
      }
      continue;
    }
    const triggerAtMs = pickupMs - offset * 60_000;
    if (triggerAtMs > nowMs) {
      plan.push({
        offsetMinutes: offset,
        identifier: `sched_${ride.id}_t${offset}`,
        triggerAtMs,
      });
    }
  }
  return plan;
}

function getLocalizedReminderCopy(
  ride: ScheduledRide,
  offsetMinutes: 0 | 30 | 10,
  language: AppLanguage,
): { title: string; body: string } {
  const timeIst = formatIstTime12h(ride.pickupAt);
  const area = getSafePickupAreaLabel(ride.pickup.address);
  const tFixed = i18n.getFixedT(language);

  if (offsetMinutes === 0) {
    return {
      title: tFixed('scheduled.notifAcceptedTitle'),
      body: tFixed('scheduled.notifAcceptedBody', { time: timeIst, area }),
    };
  }
  if (offsetMinutes === 30) {
    return {
      title: tFixed('scheduled.notif30Title', { time: timeIst }),
      body: tFixed('scheduled.notif30Body', { area }),
    };
  }
  return {
    title: tFixed('scheduled.notif10Title', { time: timeIst }),
    body: tFixed('scheduled.notif10Body', { area }),
  };
}

export async function cancelRideReminders(ids: string[] | undefined): Promise<void> {
  if (!ids || ids.length === 0) return;
  await notificationService.cancelScheduled(ids);
}

export async function syncRemindersForRide(
  ride: ScheduledRide,
  options: {
    language: AppLanguage;
    existingIds?: string[];
    nowMs?: number;
  },
): Promise<string[]> {
  if (options.existingIds && options.existingIds.length > 0) {
    await cancelRideReminders(options.existingIds);
  }
  const nowMs = options.nowMs ?? Date.now();
  const plan = buildReminderSchedulePlan(ride, nowMs);
  if (plan.length === 0) return [];

  const perm = await notificationService.getPermissionState();
  if (perm !== 'granted') {
    return [];
  }

  const createdIds: string[] = [];
  for (const item of plan) {
    const copy = getLocalizedReminderCopy(ride, item.offsetMinutes, options.language);
    const id = await notificationService.scheduleAt({
      identifier: item.identifier,
      title: copy.title,
      body: copy.body,
      triggerDate: new Date(item.triggerAtMs),
      data: { type: 'scheduled_ride', rideId: ride.id },
    });
    if (id) {
      createdIds.push(id);
    }
  }
  return createdIds;
}

export async function recalculateAllScheduledReminders(
  rides: ScheduledRide[],
  options: {
    language: AppLanguage;
    existingByRide?: Record<string, string[]>;
    nowMs?: number;
  },
): Promise<Record<string, string[]>> {
  const nextMap: Record<string, string[]> = {};
  const existing = options.existingByRide ?? {};

  // Cancel reminders for rides that are no longer active upcoming
  for (const [rideId, ids] of Object.entries(existing)) {
    const match = rides.find((r) => r.id === rideId);
    if (!match || (match.status !== 'ACCEPTED' && match.status !== 'EN_ROUTE')) {
      await cancelRideReminders(ids);
    }
  }

  for (const ride of rides) {
    if (ride.status === 'ACCEPTED' || ride.status === 'EN_ROUTE') {
      const ids = await syncRemindersForRide(ride, {
        language: options.language,
        existingIds: existing[ride.id],
        nowMs: options.nowMs,
      });
      if (ids.length > 0) {
        nextMap[ride.id] = ids;
      }
    }
  }
  return nextMap;
}
