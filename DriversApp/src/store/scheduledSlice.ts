import { SCHEDULED_RIDE_POLICY } from '../config/policy';
import { apiService } from '../services/api';
import { evaluateOngoingKycCompliance } from '../services/kyc/ongoingKycMonitor';
import { notificationService } from '../services/notifications/notificationService';
import {
  cancelRideReminders,
  getSafePickupAreaLabel,
  recalculateAllScheduledReminders,
  syncRemindersForRide,
} from '../services/notifications/scheduledReminders';
import { schedulingApi } from '../services/scheduling';
import { Ride, RideStatus, ScheduledRide, ScheduledRideStatus } from '../types';
import { evaluateDriverOnlineAvailability } from '../utils/goOnlineAvailability';
import { createUniqueId } from '../utils/id';
import { formatIstTime12h } from '../utils/istDate';
import {
  detectScheduledAcceptConflict,
  isWithinStartHeadingWindow,
  transitionScheduledRideStatus,
} from '../utils/scheduledRideStateMachine';
import { AppSliceCreator, ScheduledSlice } from './types';
import { deriveWalletState, useWalletPrototypeStore } from './walletPrototypeStore';

function buildRideFromScheduled(sched: ScheduledRide, driverPhone?: string): Ride {
  const etaMinutes = Math.max(
    5,
    Math.min(25, Math.round((Date.parse(sched.pickupAt) - Date.now()) / 60_000)),
  );
  return {
    id: sched.id,
    scheduledRideId: sched.id,
    scheduledPickupAt: sched.pickupAt,
    scheduledBonusPaise: sched.bonusPaise,
    rider: {
      id: `rider_${sched.id}`,
      name: sched.passengerFirstName,
      rating: 4.9,
      phone: sched.passengerPhone ?? driverPhone ?? '',
      totalRides: 14,
    },
    pickup: { ...sched.pickup },
    drop: { ...sched.drop },
    fare: Math.round(sched.fareEstimatePaise / 100),
    fareBreakdown: { ...sched.fareBreakdown },
    distanceKm: sched.distanceKm,
    etaMinutes,
    status: RideStatus.ACCEPTED,
    paymentMethod: sched.paymentMethod,
    paymentStatus: 'pending',
    verificationOtp: sched.verificationOtp ?? '4821',
    qrPayload: sched.qrPayload ?? `YELLA:SCHED:${sched.id}`,
    requestedAt: sched.offeredAt,
    acceptedAt: sched.acceptedAt ?? new Date().toISOString(),
  };
}

export const createScheduledSlice: AppSliceCreator<ScheduledSlice> = (set, get) => {
  const acceptInFlight = new Map<
    string,
    Promise<{
      ok: boolean;
      ride?: ScheduledRide;
      conflict?: ReturnType<typeof detectScheduledAcceptConflict>;
      errorCode?: string;
      errorMessage?: string;
    }>
  >();

  return {
    scheduledRides: [],
    scheduledOffers: [],
    scheduledLoading: false,
    scheduledError: null,
    scheduledNotificationIdsByRide: {},
    scheduledShownReminderKeys: [],
    scheduledActiveReminder: null,
    scheduledAlertNotice: null,
    scheduledNotifPermissionDenied: false,
    scheduledNotifPermissionDismissed: false,

    async refreshScheduledOffers(options) {
      set({ scheduledLoading: true, scheduledError: null });
      try {
        if (options?.simulateError) {
          throw new Error('NETWORK_ERROR');
        }
        const state = get();
        if (state.isOffline) {
          throw new Error('OFFLINE');
        }
        const offers = await schedulingApi.listOffers({
          driverId: state.driver?.id,
          vehicleType: state.driver?.vehicle?.type ?? 'cab',
        });
        const acceptedIds = new Set(
          state.scheduledRides
            .filter((r) => r.status !== 'OFFERED')
            .map((r) => r.id),
        );
        set({
          scheduledOffers: offers.filter((o) => !acceptedIds.has(o.id)),
          scheduledLoading: false,
          scheduledError: null,
        });
      } catch (err) {
        set({
          scheduledLoading: false,
          scheduledError:
            err instanceof Error && err.message === 'OFFLINE'
              ? 'You are offline. Reconnect to refresh scheduled offers.'
              : 'Could not load scheduled offers. Tap retry.',
        });
      }
    },

    async acceptScheduledOffer(rideId, options) {
      const existingFlight = acceptInFlight.get(rideId);
      if (existingFlight) return existingFlight;

      const task = (async () => {
        const state = get();
        const nowMs = options?.nowMs ?? schedulingApi.nowMs();
        const walletStore = useWalletPrototypeStore.getState();
        const walletMode = deriveWalletState(
          walletStore.balances,
          walletStore.config,
          walletStore.demoControls,
        ).mode;
        const compliance = evaluateOngoingKycCompliance({
          documents: state.kycDocuments,
          vehicle: state.kycVehicle ?? undefined,
          vehicleChangePending: state.kycProfile.vehicle_change_pending,
        });

        const avail = evaluateDriverOnlineAvailability({
          isOffline: state.isOffline,
          kycStatus: state.driver?.kycStatus,
          trainingCompleted: state.driver?.trainingCompleted,
          kycComplianceBlocked: compliance.blocked,
          kycComplianceReason: compliance.blockReason,
          walletMode,
          duesPaise: walletStore.balances.duesPaise,
          duesHardLimitPaise: walletStore.config.duesHardLimitPaise,
        });

        if (!avail.canGoOnline) {
          return {
            ok: false,
            errorCode: avail.reasonCode ?? 'UNAVAILABLE',
            errorMessage:
              avail.reasonMessage ?? 'Resolve account blocks before accepting scheduled rides.',
          };
        }

        const candidate =
          state.scheduledOffers.find((o) => o.id === rideId) ??
          (await schedulingApi.getRide(rideId));
        if (!candidate) {
          await get().refreshScheduledOffers();
          return {
            ok: false,
            errorCode: 'RIDE_NOT_FOUND',
            errorMessage: 'This offer is no longer available.',
          };
        }

        const conflict = detectScheduledAcceptConflict({
          candidate,
          existingScheduled: state.scheduledRides,
          activeRide: state.activeRide,
          nextRide: state.nextRide,
          nowMs,
        });

        if (conflict.hasConflict) {
          return {
            ok: false,
            conflict,
            errorCode: 'CONFLICT',
            errorMessage: 'This scheduled ride conflicts with your current schedule.',
          };
        }

        const driverId = state.driver?.id ?? 'drv_unknown';
        const idempotencyKey =
          options?.idempotencyKey ?? `accept_${driverId}_${rideId}`;

        try {
          const accepted = await schedulingApi.acceptRide({
            rideId,
            driverId,
            idempotencyKey,
          });

          const permState = await notificationService.getPermissionState();
          const notifIds = await syncRemindersForRide(accepted, {
            language: get().language,
            existingIds: get().scheduledNotificationIdsByRide[accepted.id],
            nowMs,
          });

          set((curr) => ({
            scheduledOffers: curr.scheduledOffers.filter((o) => o.id !== accepted.id),
            scheduledRides: [
              accepted,
              ...curr.scheduledRides.filter((r) => r.id !== accepted.id),
            ],
            scheduledNotificationIdsByRide:
              notifIds.length > 0
                ? { ...curr.scheduledNotificationIdsByRide, [accepted.id]: notifIds }
                : curr.scheduledNotificationIdsByRide,
            scheduledNotifPermissionDenied: permState !== 'granted',
            scheduledActiveReminder: {
              rideId: accepted.id,
              kind: 'accepted',
              pickupAt: accepted.pickupAt,
              area: getSafePickupAreaLabel(accepted.pickup.address),
            },
            scheduledShownReminderKeys: [
              ...curr.scheduledShownReminderKeys,
              `${accepted.id}:accepted`,
            ],
          }));

          return { ok: true, ride: accepted };
        } catch (err) {
          const code = err instanceof Error ? err.message : 'ACCEPT_FAILED';
          await get().refreshScheduledOffers();
          const msg =
            code === 'OFFER_ALREADY_TAKEN'
              ? 'Another driver accepted this offer first.'
              : code === 'OFFER_EXPIRED'
                ? 'This offer expired before confirmation.'
                : code === 'OFFER_CANCELLED'
                  ? 'The rider cancelled this scheduled ride.'
                  : 'Could not accept scheduled offer. Please try again.';
          return { ok: false, errorCode: code, errorMessage: msg };
        }
      })();

      acceptInFlight.set(rideId, task);
      return task.finally(() => {
        if (acceptInFlight.get(rideId) === task) {
          acceptInFlight.delete(rideId);
        }
      });
    },

    async releaseScheduledRide(rideId, reason, note, options) {
      const state = get();
      const target = state.scheduledRides.find((r) => r.id === rideId);
      if (!target) {
        return { ok: false, errorMessage: 'Scheduled ride not found.' };
      }
      if (target.status === 'STARTED') {
        return { ok: false, errorMessage: 'Cannot release a ride that has already started.' };
      }

      const driverId = state.driver?.id ?? 'drv_unknown';
      const idempotencyKey =
        options?.idempotencyKey ?? createUniqueId(`rel_${rideId}`);

      try {
        const released = await schedulingApi.releaseRide({
          rideId,
          driverId,
          reason,
          note,
          idempotencyKey,
        });

        await cancelRideReminders(state.scheduledNotificationIdsByRide[rideId]);

        set((curr) => {
          const nextIds = { ...curr.scheduledNotificationIdsByRide };
          delete nextIds[rideId];
          const wasActive = curr.activeRide?.scheduledRideId === rideId;
          return {
            scheduledRides: curr.scheduledRides.map((r) =>
              r.id === rideId ? released : r,
            ),
            scheduledNotificationIdsByRide: nextIds,
            scheduledActiveReminder:
              curr.scheduledActiveReminder?.rideId === rideId
                ? null
                : curr.scheduledActiveReminder,
            ...(wasActive
              ? {
                  activeRide: null,
                  chatMessages: [],
                  unreadChatCount: 0,
                }
              : {}),
          };
        });

        return { ok: true, ride: released };
      } catch (err) {
        const code = err instanceof Error ? err.message : '';
        return {
          ok: false,
          errorMessage:
            code === 'CANNOT_RELEASE_STARTED_RIDE'
              ? 'Cannot release a ride after it has started.'
              : 'Could not release ride. Please retry.',
        };
      }
    },

    async startHeadingScheduledRide(rideId, nowMs) {
      const state = get();
      const target = state.scheduledRides.find((r) => r.id === rideId);
      if (!target) return null;
      const effectiveNow = nowMs ?? schedulingApi.nowMs();

      if (state.activeRide && state.activeRide.scheduledRideId !== rideId && state.activeRide.status !== RideStatus.COMPLETED) {
        state.showToast('Complete or settle your current ride first.', 'warning');
        return null;
      }

      if (target.status === 'ACCEPTED' && !isWithinStartHeadingWindow(target, effectiveNow)) {
        state.showToast(
          `You can start heading from ${SCHEDULED_RIDE_POLICY.startHeadingWindowMinutes} min before pickup.`,
          'warning',
        );
        return null;
      }

      let updated: ScheduledRide;
      try {
        if (target.status === 'ACCEPTED') {
          updated = await schedulingApi.startHeading({
            rideId,
            driverId: state.driver?.id ?? 'drv_unknown',
          });
        } else {
          updated = target;
        }
      } catch {
        updated =
          target.status === 'ACCEPTED'
            ? transitionScheduledRideStatus(target, 'EN_ROUTE', { nowMs: effectiveNow })
            : target;
      }

      const activeFromSched = buildRideFromScheduled(updated, state.driver?.mobile);
      if (typeof apiService.rides.registerScheduledActiveRide === 'function') {
        await apiService.rides.registerScheduledActiveRide(activeFromSched);
      }

      set((curr) => ({
        scheduledRides: curr.scheduledRides.map((r) =>
          r.id === rideId ? updated : r,
        ),
        activeRide: activeFromSched,
        chatMessages: [],
        unreadChatCount: 0,
        lastTripRewardSummary: null,
        scheduledActiveReminder:
          curr.scheduledActiveReminder?.rideId === rideId
            ? null
            : curr.scheduledActiveReminder,
      }));

      return updated;
    },

    syncScheduledFromActiveRide(activeRide) {
      if (!activeRide.scheduledRideId) return;
      const schedId = activeRide.scheduledRideId;
      set((curr) => {
        const target = curr.scheduledRides.find((r) => r.id === schedId);
        if (!target) return curr;
        try {
          if (activeRide.status === RideStatus.ARRIVED && target.status === 'EN_ROUTE') {
            return {
              scheduledRides: curr.scheduledRides.map((r) =>
                r.id === schedId ? transitionScheduledRideStatus(r, 'ARRIVED') : r,
              ),
            };
          }
          if (activeRide.status === RideStatus.STARTED && target.status === 'ARRIVED') {
            return {
              scheduledRides: curr.scheduledRides.map((r) =>
                r.id === schedId ? transitionScheduledRideStatus(r, 'STARTED') : r,
              ),
            };
          }
          if (
            activeRide.status === RideStatus.COMPLETED &&
            activeRide.paymentStatus === 'completed' &&
            target.status === 'STARTED'
          ) {
            const finalFarePaise =
              activeRide.fareBreakdown.grossPaise ??
              Math.round(activeRide.fareBreakdown.grossTotal * 100);
            return {
              scheduledRides: curr.scheduledRides.map((r) =>
                r.id === schedId
                  ? transitionScheduledRideStatus(r, 'COMPLETED', { finalFarePaise })
                  : r,
              ),
            };
          }
        } catch {
          return curr;
        }
        return curr;
      });
    },

    async handleScheduledServerEvent(event) {
      const state = get();
      if (event.type === 'offer_created') {
        set((curr) => ({
          scheduledOffers: [
            event.ride,
            ...curr.scheduledOffers.filter((o) => o.id !== event.ride.id),
          ],
        }));
        return;
      }

      if (event.type === 'offer_expired') {
        set((curr) => ({
          scheduledOffers: curr.scheduledOffers.filter((o) => o.id !== event.rideId),
        }));
        return;
      }

      if (event.type === 'priority_escalated') {
        set((curr) => ({
          scheduledOffers: curr.scheduledOffers.map((o) =>
            o.id === event.rideId ? { ...o, priority: event.priority } : o,
          ),
        }));
        return;
      }

      if (event.type === 'incentive_changed') {
        set((curr) => ({
          scheduledOffers: curr.scheduledOffers.map((o) =>
            o.id === event.rideId ? { ...o, bonusPaise: event.bonusPaise } : o,
          ),
          scheduledRides: curr.scheduledRides.map((r) =>
            r.id === event.rideId ? { ...r, bonusPaise: event.bonusPaise } : r,
          ),
        }));
        return;
      }

      if (event.type === 'ride_time_changed') {
        const target = state.scheduledRides.find((r) => r.id === event.rideId);
        if (!target) return;
        const updated = { ...target, pickupAt: event.newPickupAt };
        const notifIds = await syncRemindersForRide(updated, {
          language: state.language,
          existingIds: state.scheduledNotificationIdsByRide[event.rideId],
        });
        set((curr) => ({
          scheduledRides: curr.scheduledRides.map((r) =>
            r.id === event.rideId ? updated : r,
          ),
          scheduledNotificationIdsByRide: {
            ...curr.scheduledNotificationIdsByRide,
            [event.rideId]: notifIds,
          },
          activeRide:
            curr.activeRide?.scheduledRideId === event.rideId
              ? { ...curr.activeRide, scheduledPickupAt: event.newPickupAt }
              : curr.activeRide,
        }));
        return;
      }

      if (event.type === 'ride_cancelled' || event.type === 'ride_reassigned') {
        const nextStatus: ScheduledRideStatus =
          event.type === 'ride_cancelled' ? 'CANCELLED_BY_RIDER' : 'REASSIGNED';
        const target = state.scheduledRides.find((r) => r.id === event.rideId);
        const wasEnRoute = Boolean(
          state.activeRide?.scheduledRideId === event.rideId ||
            target?.status === 'EN_ROUTE' ||
            target?.status === 'ARRIVED',
        );
        await cancelRideReminders(state.scheduledNotificationIdsByRide[event.rideId]);

        set((curr) => {
          const nextIds = { ...curr.scheduledNotificationIdsByRide };
          delete nextIds[event.rideId];
          const updatedRides = curr.scheduledRides.map((r) => {
            if (r.id !== event.rideId) return r;
            try {
              return transitionScheduledRideStatus(r, nextStatus, { reason: event.reason });
            } catch {
              return { ...r, status: nextStatus, statusReason: event.reason };
            }
          });
          return {
            scheduledOffers: curr.scheduledOffers.filter((o) => o.id !== event.rideId),
            scheduledRides: updatedRides,
            scheduledNotificationIdsByRide: nextIds,
            scheduledAlertNotice: {
              rideId: event.rideId,
              status: nextStatus,
              reason:
                event.reason ||
                (nextStatus === 'CANCELLED_BY_RIDER'
                  ? 'Rider cancelled'
                  : 'Reassigned by support'),
              wasEnRoute,
            },
            ...(curr.activeRide?.scheduledRideId === event.rideId
              ? {
                  activeRide: null,
                  chatMessages: [],
                  unreadChatCount: 0,
                }
              : {}),
          };
        });
      }
    },

    evaluateScheduledRemindersNow(nowMs) {
      const state = get();
      const effectiveNow = nowMs ?? schedulingApi.nowMs();
      const upcoming = state.scheduledRides
        .filter((r) => r.status === 'ACCEPTED')
        .sort((a, b) => Date.parse(a.pickupAt) - Date.parse(b.pickupAt));

      const hasActiveOther = Boolean(
        state.activeRide &&
          state.activeRide.status !== RideStatus.COMPLETED &&
          state.activeRide.status !== RideStatus.CANCELLED,
      );

      for (const ride of upcoming) {
        const minsLeft = Math.ceil((Date.parse(ride.pickupAt) - effectiveNow) / 60_000);
        if (minsLeft <= 0) continue;

        if (minsLeft <= 10) {
          const kind = hasActiveOther ? 'conflict_t10' : 't10';
          const key = `${ride.id}:${kind}`;
          if (!state.scheduledShownReminderKeys.includes(key)) {
            set((curr) => ({
              scheduledActiveReminder: {
                rideId: ride.id,
                kind,
                pickupAt: ride.pickupAt,
                area: getSafePickupAreaLabel(ride.pickup.address),
              },
              scheduledShownReminderKeys: [...curr.scheduledShownReminderKeys, key],
            }));
            return;
          }
        } else if (minsLeft <= 30) {
          const kind = hasActiveOther ? 'conflict_t30' : 't30';
          const key = `${ride.id}:${kind}`;
          if (!state.scheduledShownReminderKeys.includes(key)) {
            set((curr) => ({
              scheduledActiveReminder: {
                rideId: ride.id,
                kind,
                pickupAt: ride.pickupAt,
                area: getSafePickupAreaLabel(ride.pickup.address),
              },
              scheduledShownReminderKeys: [...curr.scheduledShownReminderKeys, key],
            }));
            return;
          }
        }
      }
    },

    dismissScheduledReminder: () => set({ scheduledActiveReminder: null }),
    dismissScheduledAlertNotice: () => set({ scheduledAlertNotice: null }),
    dismissScheduledNotifPermPrompt: () => set({ scheduledNotifPermissionDismissed: true }),

    async recalculateScheduledRemindersOnResume(nowMs) {
      const state = get();
      if (!state.isAuthenticated || !state.driver) return;
      const perm = await notificationService.getPermissionState();
      const nextMap = await recalculateAllScheduledReminders(state.scheduledRides, {
        language: state.language,
        existingByRide: state.scheduledNotificationIdsByRide,
        nowMs: nowMs ?? schedulingApi.nowMs(),
      });
      set({
        scheduledNotificationIdsByRide: nextMap,
        scheduledNotifPermissionDenied: perm !== 'granted',
      });
    },

    async resetScheduledState() {
      const idsByRide = get().scheduledNotificationIdsByRide;
      const allIds = Object.values(idsByRide).flat();
      await cancelRideReminders(allIds);
      set({
        scheduledRides: [],
        scheduledOffers: [],
        scheduledLoading: false,
        scheduledError: null,
        scheduledNotificationIdsByRide: {},
        scheduledShownReminderKeys: [],
        scheduledActiveReminder: null,
        scheduledAlertNotice: null,
        scheduledNotifPermissionDenied: false,
        scheduledNotifPermissionDismissed: false,
      });
    },
  };
};

export function formatScheduledBlockMessage(ride: ScheduledRide): string {
  return `Scheduled ride at ${formatIstTime12h(ride.pickupAt)} (${getSafePickupAreaLabel(ride.pickup.address)})`;
}
