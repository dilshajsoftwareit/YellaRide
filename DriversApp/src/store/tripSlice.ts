import { acceptsOffer, rideVehicleType } from './rideVehicle';
import { applyRideStopUpdate, getNextRideStop, preserveRideStops, validRideStops } from '../utils/rideStops';
import * as Haptics from 'expo-haptics';

import { isDemoMode } from '../config/policy';
import { defaultCoinState, defaultStreakState } from '../mocks/defaults';
import { buildDemoSharedJoinOffer } from '../mocks/driverData';
import { apiService } from '../services/api';
import { chatApi } from '../services/communication';
import { cancelRideReminders } from '../services/notifications/scheduledReminders';
import { schedulingApi } from '../services/scheduling';
import { streakApi } from '../services/streaks';
import { Ride, RideStatus, ScheduledRide } from '../types';
import { isChatReadOnly } from '../utils/chatHelpers';
import { isVehicleEligibleForShared } from '../utils/fare';
import { evaluateDriverOnlineAvailability } from '../utils/goOnlineAvailability';
import { createUniqueId } from '../utils/id';
import { formatIstTime12h } from '../utils/istDate';
import { triggerRideAlertCue } from '../utils/rideRequestHelpers';
import {
  acceptRequestIntoSlots,
  acceptSharedJoinOffer,
  canAcceptNewIncomingRequest,
  canAddSharedPassenger,
  canOfferSharedJoin,
  cancelSharedPassenger,
  declineSharedJoinOffer,
  evaluateOfferThrottle,
  getNextPendingSharedStop,
  hasAnyActiveSharedPassenger,
  isSharedRideAllCompleted,
  markSharedPassengerDropped,
  currentDropGroup,
  unpaidSharedDrops,
  promoteNextRideOnSettlement,
  setSharedPassengerPayment,
  shouldAutoDeclineIncomingRequest,
  syncRideFromSharedRide,
  verifySharedPassengerOtp,
} from '../utils/rideStateMachine';
import { getEffectiveCommissionPct } from '../utils/subscriptionHelpers';
import {
  canMarkScheduledArrived,
  transitionScheduledRideStatus,
  wouldOnDemandRideOverlapScheduled,
} from '../utils/scheduledRideStateMachine';
import { accrueCoins, applyCompletedRide, STREAK_MILESTONE_BONUS_PAISE, toIndiaDay } from '../utils/streak';
import { AppSliceCreator, TripSlice } from './types';
import { useWalletPrototypeStore } from './walletPrototypeStore';

export const createTripSlice: AppSliceCreator<TripSlice> = (set, get) => {
  let acceptingRideId: string | null = null;
  const decliningRideIds = new Set<string>();
  // Serialize full shared snapshots so rapid confirmations cannot overwrite each other.
  let sharedQueue = Promise.resolve();
  async function saveSharedChange(active: import('../types').Ride, next: import('../types').SharedRide) {
    try {
      const saved = await apiService.rides.syncSharedRideState?.(active.id, next);
      if (!saved?.sharedRide || saved.id !== active.id) throw new Error('INVALID_SHARED_UPDATE');
      const current = get().activeRide;
      if (current?.id !== active.id || current.sharedRide !== active.sharedRide) return null;
      return syncRideFromSharedRide(current, saved.sharedRide);
    } catch {
      get().showToast('Could not update the shared ride. Please retry.', 'warning');
      return null;
    }
  }
  function updateDrop(update: (shared: import('../types').SharedRide) => import('../types').SharedRide) {
    const rideId = get().activeRide?.id;
    sharedQueue = sharedQueue.then(async () => {
      const active = get().activeRide;
      if (!active?.sharedRide || active.id !== rideId || active.rideMode !== 'shared' || active.receiptFinalized) return;
      const next = update(active.sharedRide);
      if (next === active.sharedRide) return;
      const synced = await saveSharedChange(active, next);
      if (synced) set({ activeRide: synced });
    }).catch(() => get().showToast('Could not save this stop. Please retry.', 'warning'));
    return sharedQueue;
  }
  let completionPromise: Promise<void> | null = null;
  let paymentPromise: Promise<boolean> | null = null;
  let advancePromise: Promise<{
    outcome: 'PROMOTED' | 'CANCELLED_TO_HOME' | 'PROMPT_SCHEDULED' | 'HOME' | 'BLOCKED_UNPAID';
    finalizedRide: Ride | null;
    promotedRide: Ride | null;
    scheduledRide?: ScheduledRide | null;
    reasonMessage?: string;
  }> | null = null;

  return {
    incomingRide: null,
    incomingRequests: [],
    requestsSeenToday: 4,
    lastOfferAtMs: null,
    lastAcceptedAtMs: null,
    lastDeclinedAtMs: null,
    activeRide: null,
    nextRide: null,
    nextRideNotice: null,
    queuedPreviewRide: null,
    rideHistory: [],
    chatMessages: [],
    unreadChatCount: 0,
    nextRideChatMessages: [],
    nextRideUnreadChatCount: 0,
    promotedFromRideIds: [],
    riderTyping: false,
    archivedChatsByRideId: {},
    todayEarnings: 387,
    todayTripsCount: 2,
    streakState: {
      ...defaultStreakState,
      history: defaultStreakState.history.map((h) => ({ ...h })),
    },
    streakMonthsCache: {},
    celebratedMilestonesByMonth: {},
    claimedMilestonesByMonth: {},
    coinState: {
      ...defaultCoinState,
      ledger: defaultCoinState.ledger.map((l) => ({ ...l })),
    },
    lastTripRewardSummary: null,
    queuePreviewRide: (ride) => {
      const { activeRide, queuedPreviewRide } = get();
      if (
        !activeRide ||
        activeRide.status !== 'STARTED' ||
        activeRide.paymentStatus === 'completed' ||
        queuedPreviewRide
      ) {
        return false;
      }
      set({
        queuedPreviewRide: {
          ...ride,
          previewOnly: true,
          pickup: { ...ride.pickup },
          drop: { ...ride.drop },
        },
      });
      return true;
    },
    clearQueuedPreviewRide: () => set({ queuedPreviewRide: null }),
    clearNextRideNotice: () => set({ nextRideNotice: null }),

    receiveNextRideChatMessage: (message) =>
      set((state) => {
        if (!state.nextRide || state.nextRide.id !== message.rideId) return state;
        if (state.nextRideChatMessages.some((m) => m.id === message.id)) return state;
        return {
          nextRideChatMessages: [...state.nextRideChatMessages, message],
          nextRideUnreadChatCount: state.nextRideUnreadChatCount + 1,
        };
      }),

    markNextRideCancelled: (reason, rideId) =>
      set((state) => {
        if (!state.nextRide) return state;
        if (rideId && state.nextRide.id !== rideId) return state;
        const msg = reason?.trim() || 'Your next ride was cancelled.';
        return {
          nextRide: {
            ...state.nextRide,
            queueStatus: 'cancelled',
            cancelReason: msg,
          },
          nextRideNotice: msg,
        };
      }),

    async cancelNextRide(reason = 'Driver cancelled queued ride') {
      const queued = get().nextRide;
      if (!queued) return;
      await apiService.rides.cancelRide(queued.id, reason, false);
      if (get().nextRide?.id !== queued.id) return;
      set({
        nextRide: null,
        nextRideChatMessages: [],
        nextRideUnreadChatCount: 0,
      });
    },

    async loadRideHistory() {
      const history = await apiService.rides.getRideHistory();
      set({ rideHistory: history });
    },

    async refreshStreaks() {
      const [streakState, coinState] = await Promise.all([
        apiService.rewards.getStreakState(),
        apiService.rewards.getCoinLedger(),
      ]);
      set({ streakState, coinState });
    },

    async fetchStreakMonth(yearMonth, options) {
      const cacheKey = `${get().driver?.id ?? 'anon'}::${yearMonth}`;
      const existing = get().streakMonthsCache[cacheKey];
      if (existing && !options?.force && !options?.simulateError) {
        return existing;
      }
      const summary = await streakApi.getMonth({
        driverId: get().driver?.id ?? 'anon',
        yearMonth,
        currentStreakState: get().streakState,
        nowMs: options?.nowMs,
        simulateError: options?.simulateError,
      });
      set((state) => ({
        streakMonthsCache: { ...state.streakMonthsCache, [cacheKey]: summary },
      }));
      return summary;
    },

    celebrateAndClaimMilestone(yearMonth, milestone) {
      const state = get();
      const prevCelebrated = state.celebratedMilestonesByMonth[yearMonth] ?? [];
      const prevClaimed = state.claimedMilestonesByMonth[yearMonth] ?? [];
      const celebratedNow = !prevCelebrated.includes(milestone);
      const bonusPaise = STREAK_MILESTONE_BONUS_PAISE[milestone] ?? 0;
      const driverId = state.driver?.id ?? 'anon';
      const eventId = `streak_bonus_${driverId}_${yearMonth}_${milestone}`;

      let bonusCredited = false;
      if (!prevClaimed.includes(milestone) && bonusPaise > 0) {
        const res = useWalletPrototypeStore.getState().creditStreakBonus({
          eventId,
          milestone,
          yearMonth,
          bonusPaise,
        });
        bonusCredited = !res.alreadyCredited;
      }

      if (celebratedNow || !prevClaimed.includes(milestone)) {
        set((curr) => ({
          celebratedMilestonesByMonth: celebratedNow
            ? {
                ...curr.celebratedMilestonesByMonth,
                [yearMonth]: [...(curr.celebratedMilestonesByMonth[yearMonth] ?? []), milestone],
              }
            : curr.celebratedMilestonesByMonth,
          claimedMilestonesByMonth: !(curr.claimedMilestonesByMonth[yearMonth] ?? []).includes(
            milestone,
          )
            ? {
                ...curr.claimedMilestonesByMonth,
                [yearMonth]: [...(curr.claimedMilestonesByMonth[yearMonth] ?? []), milestone],
              }
            : curr.claimedMilestonesByMonth,
        }));
      }

      return { celebratedNow, bonusCredited, bonusPaise };
    },

    async setStreakOptIn(optedIn) {
      const updated = await apiService.rewards.setStreakOptIn(optedIn);
      set({ streakState: updated });
    },

    async triggerSimulatedRequest(options) {
      if (!isDemoMode() || apiService.mode !== 'mock') return null;
      const state = get();
      const nowMs = Date.now();
      const { driver, activeRide, nextRide, incomingRide } = state;
      if (!driver?.isOnline) {
        return null;
      }
      if (options?.manualDemo) {
        if (activeRide) {
          state.showToast('Complete the active trip before simulating a new ride.', 'info');
          return null;
        }
      } else {
        const throttle = evaluateOfferThrottle({
          activeRide,
          nextRide,
          incomingRide,
          lastOfferAtMs: state.lastOfferAtMs,
          lastAcceptedAtMs: state.lastAcceptedAtMs,
          lastDeclinedAtMs: state.lastDeclinedAtMs,
          nowMs,
        });
        if (!throttle.allowed) {
          return null;
        }
      }
      const vehicleType = rideVehicleType(state);
      if (
        options?.forceMode === 'shared' &&
        (!state.acceptSharedRides || !isVehicleEligibleForShared(vehicleType))
      ) {
        return null;
      }
      const wallet = useWalletPrototypeStore.getState();
      const walletMode = wallet.getSummary().walletState.mode;
      const avail = evaluateDriverOnlineAvailability({
        isOffline: state.isOffline,
        kycStatus: driver.kycStatus,
        trainingCompleted: driver.trainingCompleted,
        walletMode,
        duesPaise: wallet.balances.duesPaise,
        duesHardLimitPaise: wallet.config.duesHardLimitPaise,
      });
      if (!avail.canReceiveRides) {
        if (avail.reasonMessage) {
          state.showToast(avail.reasonMessage, 'warning');
        }
        return null;
      }
      const overlap = wouldOnDemandRideOverlapScheduled(state.scheduledRides);
      if (overlap.blocked) {
        return null;
      }
      const { discountPct } = getEffectiveCommissionPct(undefined, state.subscription);
      const ride = await apiService.rides.simulateIncomingRequest(vehicleType, {
        forceMode: options?.forceMode,
        withStops: options?.withStops,
        commissionDiscountPct: discountPct,
      });
      const latest = get();
      if (!acceptsOffer(latest, ride)) return null;
      const latestNowMs = Date.now();
      if (!latest.driver?.isOnline || latest.driver.id !== driver.id || latest.isOffline) return null;
      if (options?.manualDemo) {
        if (latest.activeRide) {
          return null;
        }
      } else {
        const latestThrottle = evaluateOfferThrottle({
          activeRide: latest.activeRide,
          nextRide: latest.nextRide,
          incomingRide: latest.incomingRide,
          lastOfferAtMs: latest.lastOfferAtMs,
          lastAcceptedAtMs: latest.lastAcceptedAtMs,
          lastDeclinedAtMs: latest.lastDeclinedAtMs,
          nowMs: latestNowMs,
        });
        if (!latestThrottle.allowed) {
          if (shouldAutoDeclineIncomingRequest({ activeRide: latest.activeRide, nextRide: latest.nextRide })) {
            void apiService.rides.declineRide(ride.id);
          }
          return null;
        }
      }
      const expiresAt = latestNowMs + 15000;
      set((s) => {
        const filtered = s.incomingRequests.filter((item) => item.ride.id !== ride.id);
        const nextQueue = [{ ride, expiresAt }, ...filtered].slice(0, 5);
        return {
          incomingRide: nextQueue[0]?.ride ?? null,
          incomingRequests: nextQueue,
          requestsSeenToday: s.requestsSeenToday + 1,
          lastOfferAtMs: latestNowMs,
        };
      });
      void triggerRideAlertCue({
        ride,
        notificationsEnabled: state.notificationsEnabled,
      });
      return ride;
    },

    receiveRideStopUpdate(update) {
      if (!validRideStops(update.stops)) return;
      set(state => {
        const activeRide = state.activeRide ? applyRideStopUpdate(state.activeRide, update) : null;
        const nextRoute = state.nextRide ? applyRideStopUpdate(state.nextRide, update) : null;
        const nextRide = nextRoute && state.nextRide && nextRoute !== state.nextRide
          ? { ...state.nextRide, ...nextRoute } : state.nextRide;
        const incomingRide = state.incomingRide ? applyRideStopUpdate(state.incomingRide, update) : null;
        let queueChanged = false;
        const incomingRequests = state.incomingRequests.map(item => {
          const ride = applyRideStopUpdate(item.ride, update);
          if (ride === item.ride) return item;
          queueChanged = true;
          return { ...item, ride };
        });
        if (activeRide === state.activeRide && nextRide === state.nextRide &&
            incomingRide === state.incomingRide && !queueChanged) return state;
        return { activeRide, nextRide, incomingRide, incomingRequests: queueChanged ? incomingRequests : state.incomingRequests };
      });
    },

    async completeRideStop(stopId) {
      const active = get().activeRide;
      if (!active || active.status !== RideStatus.STARTED || getNextRideStop(active)?.id !== stopId ||
          completionPromise || !apiService.rides.completeRideStop) throw new Error('STOP_ORDER_CHANGED');
      const updated = await apiService.rides.completeRideStop(active.id, stopId, active.routeRevision ?? 0);
      const latest = get().activeRide;
      if (!latest || latest.id !== active.id || latest.status !== RideStatus.STARTED) return;
      const merged = applyRideStopUpdate(latest, updated);
      if (!merged.stops?.some(stop => stop.id === stopId && stop.completedAt)) throw new Error('STOP_NOT_CONFIRMED');
      set({ activeRide: merged });
    },

    async simulatePassengerStop() {
      const active = get().activeRide;
      if (!isDemoMode() || apiService.mode !== 'mock' || !active || completionPromise || !apiService.rides.simulatePassengerStop) return;
      const updated = await apiService.rides.simulatePassengerStop(active.id);
      get().receiveRideStopUpdate(updated);
    },

    async triggerSimulatedSharedRequest(options) {
      return get().triggerSimulatedRequest({
        forceMode: 'shared',
        manualDemo: options?.manualDemo,
      });
    },

    setIncomingRide: (ride) => {
      if (!ride) {
        set({ incomingRide: null, incomingRequests: [] });
        return;
      }
      const state = get();
      if (!acceptsOffer(state, ride)) return;
      if (ride.rideMode !== 'shared' && ride.stops !== undefined && !validRideStops(ride.stops)) {
        state.showToast('Ride stop details are invalid. Wait for an updated request.', 'warning');
        return;
      }
      const wallet = useWalletPrototypeStore.getState();
      const avail = evaluateDriverOnlineAvailability({
        isOffline: state.isOffline,
        kycStatus: state.driver?.kycStatus,
        trainingCompleted: state.driver?.trainingCompleted,
        walletMode: wallet.getSummary().walletState.mode,
        duesPaise: wallet.balances.duesPaise,
        duesHardLimitPaise: wallet.config.duesHardLimitPaise,
      });
      if (!state.driver?.isOnline || !avail.canReceiveRides) {
        set((s) => ({
          incomingRide: null,
          incomingRequests: [],
          driver:
            !avail.canReceiveRides && s.driver ? { ...s.driver, isOnline: false } : s.driver,
        }));
        if (avail.reasonMessage) {
          state.showToast(avail.reasonMessage, 'warning');
        }
        return;
      }
      const overlap = wouldOnDemandRideOverlapScheduled(
        state.scheduledRides,
        Date.now(),
        Math.max(15, ride.etaMinutes + Math.round(ride.distanceKm * 2.5)),
      );
      if (overlap.blocked && overlap.conflictingScheduledRide) {
        void apiService.rides.declineRide(ride.id);
        return;
      }
      const slots = { activeRide: state.activeRide, nextRide: state.nextRide };
      const nowMs = Date.now();
      const throttle = evaluateOfferThrottle({
        activeRide: state.activeRide,
        nextRide: state.nextRide,
        incomingRide: state.incomingRide,
        lastOfferAtMs: state.lastOfferAtMs,
        lastAcceptedAtMs: state.lastAcceptedAtMs,
        lastDeclinedAtMs: state.lastDeclinedAtMs,
        nowMs,
      });
      if (!throttle.allowed) {
        if (shouldAutoDeclineIncomingRequest(slots)) {
          void apiService.rides.declineRide(ride.id);
        }
        return;
      }
      set((s) => {
        const filtered = s.incomingRequests.filter((item) => item.ride.id !== ride.id);
        const nextQueue = [
          { ride, expiresAt: nowMs + 15000 },
          ...filtered,
        ].slice(0, 5);
        return {
          incomingRide: ride,
          incomingRequests: nextQueue,
          requestsSeenToday: s.requestsSeenToday + 1,
          lastOfferAtMs: nowMs,
        };
      });
      void triggerRideAlertCue({
        ride,
        notificationsEnabled: state.notificationsEnabled,
      });
    },

    async acceptIncomingRide(rideId) {
      const state = get();
      const wallet = useWalletPrototypeStore.getState();
      const avail = evaluateDriverOnlineAvailability({
        isOffline: state.isOffline,
        kycStatus: state.driver?.kycStatus,
        trainingCompleted: state.driver?.trainingCompleted,
        walletMode: wallet.getSummary().walletState.mode,
        duesPaise: wallet.balances.duesPaise,
        duesHardLimitPaise: wallet.config.duesHardLimitPaise,
      });
      if (!avail.canReceiveRides) {
        if (avail.reasonMessage) {
          state.showToast(avail.reasonMessage, 'warning');
        }
        return null;
      }
      const targetId = rideId ?? state.incomingRide?.id ?? state.incomingRequests[0]?.ride.id;
      const queuedRequest = state.incomingRequests.find(item => item.ride.id === targetId);
      if (!state.driver?.isOnline || !queuedRequest || acceptingRideId || (targetId && decliningRideIds.has(targetId))) return null;
      if (queuedRequest.expiresAt <= Date.now()) {
        state.showToast('Ride request expired.', 'warning');
        return null;
      }
      if (!state.gpsEnabled) { state.showToast('Enable GPS before accepting rides.', 'warning'); return null; }
      const targetCandidate =
        state.incomingRequests.find((r) => r.ride.id === targetId)?.ride ?? state.incomingRide;
      const estTripMins = targetCandidate
        ? Math.max(15, targetCandidate.etaMinutes + Math.round(targetCandidate.distanceKm * 2.5))
        : 25;
      const overlap = wouldOnDemandRideOverlapScheduled(
        state.scheduledRides,
        Date.now(),
        estTripMins,
      );
      if (overlap.blocked && overlap.conflictingScheduledRide) {
        state.showToast(
          `Cannot accept: overlaps scheduled ride at ${formatIstTime12h(overlap.conflictingScheduledRide.pickupAt)}.`,
          'warning',
        );
        return null;
      }
      if (
        !targetId ||
        !canAcceptNewIncomingRequest({ activeRide: state.activeRide, nextRide: state.nextRide })
      ) {
        return null;
      }
      acceptingRideId = targetId;
      try {
        const acceptedResponse = await apiService.rides.acceptRide(targetId);
        const latest = get();
        const accepted = preserveRideStops(acceptedResponse, latest.incomingRequests.find(item => item.ride.id === targetId)?.ride ?? targetCandidate);
        if (latest.driver?.id !== state.driver?.id || !latest.isAuthenticated) return null;
        const { slots: nextSlots, targetSlot } = acceptRequestIntoSlots(
          { activeRide: latest.activeRide, nextRide: latest.nextRide },
          accepted,
        );
        if (targetSlot === 'rejected') {
          return null;
        }
        if (targetSlot === 'next') {
          const acceptedAtMs = Date.now();
          set((s) => {
            const remaining = s.incomingRequests.filter((item) => item.ride.id !== targetId);
            return {
              incomingRide: remaining[0]?.ride ?? null,
              incomingRequests: remaining,
              nextRide: nextSlots.nextRide,
              nextRideNotice: null,
              nextRideChatMessages: [],
              nextRideUnreadChatCount: 0,
              lastAcceptedAtMs: acceptedAtMs,
            };
          });
          return nextSlots.nextRide;
        }
        set({
          incomingRide: null,
          incomingRequests: [],
          activeRide: nextSlots.activeRide,
          chatMessages: [],
          unreadChatCount: 0,
          lastTripRewardSummary: null,
          lastAcceptedAtMs: Date.now(),
        });
        return nextSlots.activeRide;
      } finally {
        acceptingRideId = null;
      }
    },

    async declineIncomingRide(missed = false, rideId) {
      const targetId = rideId ?? get().incomingRide?.id ?? get().incomingRequests[0]?.ride.id;
      if (!targetId || acceptingRideId === targetId || decliningRideIds.has(targetId) ||
        !get().incomingRequests.some((item) => item.ride.id === targetId)) return;
      const driverId = get().driver?.id;
      decliningRideIds.add(targetId);
      try {
        await apiService.rides.declineRide(targetId);
      } catch {
        if (!missed) {
          get().showToast('Unable to decline request. Try again.', 'warning');
          return;
        }
        // An expired request must disappear locally even if its server notification failed.
      } finally {
        decliningRideIds.delete(targetId);
      }
      if (get().driver?.id !== driverId) return;
      const declinedAtMs = Date.now();
      set((state) => {
        const remaining = state.incomingRequests.filter((item) => item.ride.id !== targetId);
        return {
          incomingRequests: remaining,
          incomingRide: remaining[0]?.ride ?? null,
          lastDeclinedAtMs: declinedAtMs,
          driver: state.driver
            ? {
                ...state.driver,
                acceptanceRate: Math.max(50, state.driver.acceptanceRate - (missed ? 2 : 1)),
              }
            : null,
        };
      });
      if (missed) {
        get().showToast('Ride request timer ended and was auto-declined.', 'warning');
      }
    },

    async markArrived() {
      const active = get().activeRide;
      if (!active) return;
      if (active.status === RideStatus.ARRIVED && active.arrivedAt) {
        return;
      }
      if (active.scheduledPickupAt) {
        const check = canMarkScheduledArrived(active.scheduledPickupAt);
        if (!check.allowed) {
          throw new Error(`ARRIVED_TOO_EARLY:${check.minutesRemaining}`);
        }
      }
      const updated = await apiService.rides.markArrived(active.id);
      if (active.scheduledRideId) {
        try {
          await schedulingApi.markArrived({
            rideId: active.scheduledRideId,
            driverId: get().driver?.id ?? 'drv_unknown',
          });
        } catch {
          // Best-effort sync with scheduling mock/backend
        }
      }
      const latest = get().activeRide;
      if (latest?.id !== active.id) return;
      const merged = preserveRideStops(updated, latest);
      set({ activeRide: merged });
      get().syncScheduledFromActiveRide(merged);
    },

    async verifyAndStartRide(codeOrOtp) {
      const active = get().activeRide;
      if (!active || active.status !== RideStatus.ARRIVED) return false;
      if (active.rideMode === 'shared' && active.sharedRide) {
        if (apiService.mode !== 'mock') { get().showToast('Shared passenger verification requires backend support.', 'warning'); return false; }
        const nextStop = getNextPendingSharedStop(active.sharedRide);
        const waitingPax =
          (nextStop?.type === 'pickup'
            ? active.sharedRide.passengers.find((p) => p.id === nextStop.passengerId)
            : undefined) ??
          active.sharedRide.passengers.find((p) => p.status === 'WAITING');
        if (!waitingPax) return false;
        let demoFallbackOtp: string | undefined;
        if (apiService.mode === 'mock' && isDemoMode()) {
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          demoFallbackOtp = (require('../mocks/driverData') as { DEMO_RIDE_OTP: string }).DEMO_RIDE_OTP;
        }
        const res = verifySharedPassengerOtp(
          active.sharedRide,
          waitingPax.id,
          codeOrOtp,
          demoFallbackOtp,
        );
        if (!res.ok) return false;
        try {
          const synced = await saveSharedChange(active, res.shared);
          if (!synced) return false;
          const started = await apiService.rides.verifyAndStartRide(active.id, codeOrOtp);
          if (started.status !== RideStatus.STARTED) return false;
          set({
            activeRide: {
              ...started,
              ...synced,
              status: RideStatus.STARTED,
              startedAt: started.startedAt ?? new Date().toISOString(),
            },
          });
          return true;
        } catch {
          return false;
        }
      }
      try {
        const updated = await apiService.rides.verifyAndStartRide(active.id, codeOrOtp);
        if (updated.status !== RideStatus.STARTED) return false;
        const latest = get().activeRide;
        if (latest?.id !== active.id) return false;
        const merged = preserveRideStops(updated, latest);
        set({ activeRide: merged });
        get().syncScheduledFromActiveRide(merged);
        return true;
      } catch (error) {
        if (error instanceof Error && /expir/i.test(error.message)) throw error;
        return false;
      }
    },

    async verifySharedPickup(passengerId, otp) {
      const active = get().activeRide;
      if (active?.sharedRide && unpaidSharedDrops(active.sharedRide).length) return false;
      if (!active || active.rideMode !== 'shared' || !active.sharedRide) return false;
      if (apiService.mode !== 'mock') { get().showToast('Shared passenger verification requires backend support.', 'warning'); return false; }
      let demoFallbackOtp: string | undefined;
      if (apiService.mode === 'mock' && isDemoMode()) {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        demoFallbackOtp = (require('../mocks/driverData') as { DEMO_RIDE_OTP: string }).DEMO_RIDE_OTP;
      }
      const res = verifySharedPassengerOtp(active.sharedRide, passengerId, otp, demoFallbackOtp);
      if (!res.ok) return false;
      const synced = await saveSharedChange(active, res.shared);
      if (!synced) return false;
      set({ activeRide: synced });
      return true;
    },

    async dropSharedPassenger(passengerId) {
      if (get().activeRide?.status !== RideStatus.STARTED) return;
      return updateDrop(shared => {
        const group = currentDropGroup(shared);
        if (group[0]?.passengerId !== passengerId) return shared;
        return group.reduce((state, stop) => markSharedPassengerDropped(state, stop.passengerId), shared);
      });
    },

    async cancelSharedPassenger(passengerId, isNoShow, reason) {
      const active = get().activeRide;
      if (!active || active.rideMode !== 'shared' || !active.sharedRide) return;
      const nextShared = cancelSharedPassenger(
        active.sharedRide,
        passengerId,
        isNoShow ? 'NO_SHOW' : 'CANCELLED',
        reason,
      );
      if (!hasAnyActiveSharedPassenger(nextShared) && !isSharedRideAllCompleted(nextShared)) {
        // Every passenger cancelled/no-show -> cancel whole trip
        await get().cancelActiveRide(reason ?? 'All passengers no-show / cancelled', isNoShow);
        return;
      }
      const synced = await saveSharedChange(active, nextShared);
      if (!synced) return;
      set({ activeRide: synced });
    },

    triggerSharedJoinOffer() {
      if (!isDemoMode() || apiService.mode !== 'mock') return;
      const state = get();
      const active = state.activeRide;
      const nowMs = Date.now();
      if (!active || active.rideMode !== 'shared' || !active.sharedRide) return;
      if (!canAddSharedPassenger(active.sharedRide, 1)) {
        get().showToast('Vehicle capacity full for additional shared riders.', 'info');
        return;
      }
      if (
        !canOfferSharedJoin({
          activeRide: active,
          incomingRide: state.incomingRide,
          lastOfferAtMs: state.lastOfferAtMs,
          lastAcceptedAtMs: state.lastAcceptedAtMs,
          lastDeclinedAtMs: state.lastDeclinedAtMs,
          nowMs,
        })
      ) {
        return;
      }
      const { discountPct } = getEffectiveCommissionPct(undefined, state.subscription);
      const offer = buildDemoSharedJoinOffer(active.sharedRide.vehicleType, discountPct);
      get().receiveSharedJoinOffer(offer);
    },

    receiveSharedJoinOffer(offer) {
      const state = get();
      const active = state.activeRide;
      const nowMs = Date.now();
      if (!active || active.rideMode !== 'shared' || !active.sharedRide) return;
      if (!canAddSharedPassenger(active.sharedRide, offer.passenger.seats || 1)) {
        return;
      }
      if (
        !canOfferSharedJoin({
          activeRide: active,
          incomingRide: state.incomingRide,
          lastOfferAtMs: state.lastOfferAtMs,
          lastAcceptedAtMs: state.lastAcceptedAtMs,
          lastDeclinedAtMs: state.lastDeclinedAtMs,
          nowMs,
        })
      ) {
        return;
      }
      const nextShared = { ...active.sharedRide, pendingJoinOffer: offer };
      set({ activeRide: syncRideFromSharedRide(active, nextShared), lastOfferAtMs: nowMs });
      get().showToast(`${offer.passenger.name} wants to join your shared ride.`, 'info');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
    },

    async respondSharedJoinOffer(accept) {
      const active = get().activeRide;
      if (!active || active.rideMode !== 'shared' || !active.sharedRide) return;
      const offer = active.sharedRide.pendingJoinOffer;
      if (!offer) return;
      const nextShared = accept
        ? acceptSharedJoinOffer(active.sharedRide, offer).shared
        : declineSharedJoinOffer(active.sharedRide);
      const synced = await saveSharedChange(active, nextShared);
      if (!synced) return;
      const nowMs = Date.now();
      set({
        activeRide: synced,
        ...(accept ? { lastAcceptedAtMs: nowMs } : { lastDeclinedAtMs: nowMs }),
      });
      if (accept) {
        get().showToast(`${offer.passenger.name} added to your shared route.`, 'success');
      } else {
        get().showToast('Mid-route passenger request declined.', 'info');
      }
    },

    async confirmSharedPassengerPayment(passengerId, method, status = 'completed') {
      return updateDrop(shared => {
        const pax = shared.passengers.find(p => p.id === passengerId);
        if (pax?.status !== 'DROPPED' || pax.paymentStatus === 'completed') return shared;
        return setSharedPassengerPayment(shared, passengerId, method, status);
      });
    },

    async setSoloPassengerPayment(paid, method) {
      const active = get().activeRide;
      if (!active || active.rideMode === 'shared') return;
      if (active.receiptFinalized) return;
      const nowIso = new Date().toISOString();
      set({
        activeRide: {
          ...active,
          paymentMethod: method,
          paymentStatus: paid ? 'completed' : 'pending',
          paidAt: paid ? active.paidAt ?? nowIso : undefined,
          receiptFinalized: false,
        },
      });
    },

    async completeTrip() {
      const active = get().activeRide;
      if (!active || active.status === 'COMPLETED') return;
      if (getNextRideStop(active)) throw new Error('STOPS_INCOMPLETE');
      if (
        active.rideMode === 'shared' &&
        active.sharedRide &&
        (!isSharedRideAllCompleted(active.sharedRide) || unpaidSharedDrops(active.sharedRide).length > 0)
      ) {
        throw new Error('SHARED_STOPS_INCOMPLETE');
      }
      if (completionPromise) return completionPromise;

      const p = (async () => {
        try {
          const response = await apiService.rides.completeRide(active.id);
          const updated = preserveRideStops(response, get().activeRide);
          // Do not let a late response replace a different ride that became active meanwhile.
          if (get().activeRide?.id !== active.id || get().activeRide?.status === 'COMPLETED')
            return;
          if (updated.status !== RideStatus.COMPLETED || getNextRideStop(updated)) throw new Error('STOPS_INCOMPLETE');
          const prevStreak = get().streakState;
          const nextStreak = applyCompletedRide(prevStreak, updated);
          const { coinState: nextCoins, coinsEarned } = accrueCoins(
            get().coinState,
            updated.distanceKm,
            {
              tripId: updated.id,
              date: toIndiaDay(updated.completedAt ?? updated.requestedAt),
            },
          );

          set({
            activeRide: updated,
            streakState: nextStreak,
            coinState: nextCoins,
            lastTripRewardSummary: {
              streakDayRecorded: nextStreak.optedIn && nextStreak.todayQualified,
              currentStreak: nextStreak.currentStreak,
              kmAdded: updated.distanceKm,
              coinsEarned,
            },
          });
        } finally {
          // Wait until assignment completes via outer .finally
        }
      })();
      completionPromise = p;
      return p.finally(() => {
        if (completionPromise === p) {
          completionPromise = null;
        }
      });
    },

    async confirmPayment(simulateFailure = false, paymentMethodOverride) {
      const active = get().activeRide;
      if (!active) return false;
      if (active.paymentStatus === 'completed' && active.receiptFinalized !== false) return true;
      if (paymentPromise) return paymentPromise;

      const p = (async () => {
        try {
          const updatedRaw = await apiService.rides.confirmPayment(
            active.id,
            simulateFailure,
            paymentMethodOverride,
          );
          if (updatedRaw.paymentStatus !== 'completed') return false;
          if (apiService.mode !== 'mock') {
            // A real ride receipt is authoritative; never post an illustrative local ledger entry.
            const paidRide = { ...updatedRaw, receiptFinalized: true };
            set(state => ({ activeRide: paidRide, rideHistory: [paidRide, ...state.rideHistory.filter(r => r.id !== paidRide.id)] }));
            return true;
          }
          const updated: Ride = {
            ...updatedRaw,
            paidAt: active.paidAt ?? new Date().toISOString(),
            receiptFinalized: true,
          };
          if (get().activeRide?.id !== active.id) return true;
          const alreadyRecorded =
            get().activeRide?.paymentStatus === 'completed' &&
            get().activeRide?.receiptFinalized !== false;

          const { discountPct } = getEffectiveCommissionPct(undefined, get().subscription);
          const farePaise =
            updated.fareBreakdown.grossPaise ??
            Math.round(updated.fareBreakdown.grossTotal * 100);
          const paymentMode = updated.paymentMethod === 'cash' ? 'CASH' : 'ONLINE';
          const settled = useWalletPrototypeStore.getState().settleCompletedRide({
            rideId: updated.id,
            routeShort: `${updated.pickup.address.split(',')[0]} -> ${updated.drop.address.split(',')[0]}`,
            paymentMode,
            farePaise,
            commissionDiscountPct: discountPct,
          });
          if (updated.scheduledRideId && updated.scheduledBonusPaise && updated.scheduledBonusPaise > 0) {
            useWalletPrototypeStore.getState().creditScheduledBonus({
              eventId: `sched_bonus_${updated.scheduledRideId}`,
              rideId: updated.scheduledRideId,
              bonusPaise: updated.scheduledBonusPaise,
              routeShort: `${updated.pickup.address.split(',')[0]} -> ${updated.drop.address.split(',')[0]}`,
            });
          }
          if (updated.scheduledRideId) {
            try {
              await schedulingApi.completeRide({
                rideId: updated.scheduledRideId,
                driverId: get().driver?.id ?? 'drv_unknown',
                finalFarePaise: farePaise,
              });
            } catch {
              // Best-effort sync
            }
            await cancelRideReminders(
              get().scheduledNotificationIdsByRide[updated.scheduledRideId],
            );
          }
          const settledNetRupees = Number(
            ((settled.ride.farePaise -
              settled.ride.commissionPaise -
              settled.ride.gstPaise -
              settled.ride.tdsPaise) /
              100).toFixed(2),
          );

          set((state) => ({
            activeRide: updated,
            rideHistory: [updated, ...state.rideHistory.filter((r) => r.id !== updated.id)],
            ...(alreadyRecorded || settled.alreadySettled
              ? {}
              : {
                  todayEarnings: Number((state.todayEarnings + settledNetRupees).toFixed(2)),
                  todayTripsCount: state.todayTripsCount + 1,
                  driver: state.driver
                    ? { ...state.driver, totalTrips: state.driver.totalTrips + 1 }
                    : null,
                }),
          }));
          get().syncScheduledFromActiveRide(updated);
          return true;
        } catch {
          return false;
        }
      })();
      paymentPromise = p;
      return p.finally(() => {
        if (paymentPromise === p) {
          paymentPromise = null;
        }
      });
    },

    async advanceAfterPayment() {
      if (advancePromise) return advancePromise;
      const initialActive = get().activeRide;
      if (!initialActive) {
        return {
          outcome: 'HOME' as const,
          finalizedRide: null,
          promotedRide: null,
        };
      }
      if (
        initialActive.status !== RideStatus.COMPLETED ||
        initialActive.paymentStatus !== 'completed' ||
        initialActive.receiptFinalized === false
      ) {
        return {
          outcome: 'BLOCKED_UNPAID' as const,
          finalizedRide: null,
          promotedRide: null,
        };
      }

      const p = (async () => {
        const current = get();
        const active = current.activeRide;
        if (!active) {
          return {
            outcome: 'HOME' as const,
            finalizedRide: null,
            promotedRide: null,
          };
        }
        if (
          active.status !== RideStatus.COMPLETED ||
          active.paymentStatus !== 'completed' ||
          active.receiptFinalized === false
        ) {
          return {
            outcome: 'BLOCKED_UNPAID' as const,
            finalizedRide: null,
            promotedRide: null,
          };
        }

        let apiValid = true;
        let apiInvalidReason: string | undefined;
        if (
          current.nextRide &&
          current.nextRide.queueStatus === 'queued' &&
          !current.isOffline &&
          typeof apiService.rides.validateQueuedRide === 'function'
        ) {
          try {
            const check = await apiService.rides.validateQueuedRide(current.nextRide.id);
            apiValid = check.valid;
            apiInvalidReason = check.reason;
          } catch {
            apiValid = true;
          }
        }

        let finalized = active;
        if (!current.isOffline) {
          try {
            finalized = await apiService.rides.finalizeRide(active.id);
            if (active.riderRatingGiven) {
              finalized = { ...finalized, riderRatingGiven: active.riderRatingGiven, riderFeedbackTags: active.riderFeedbackTags, riderComment: active.riderComment };
            }
          } catch {
            finalized = { ...active, status: RideStatus.COMPLETED };
          }
        }

        const latest = get();
        const result = promoteNextRideOnSettlement(
          { activeRide: latest.activeRide, nextRide: latest.nextRide },
          latest.promotedFromRideIds,
          { apiValid, apiInvalidReason, scheduledRides: latest.scheduledRides },
        );
        if (!result.changed || result.decision.type === 'STAY_ON_PAYMENT') {
          return {
            outcome: 'BLOCKED_UNPAID' as const,
            finalizedRide: null,
            promotedRide: null,
          };
        }

        set((state) => {
          const archived =
            state.chatMessages.length > 0
              ? { ...state.archivedChatsByRideId, [active.id]: state.chatMessages }
              : state.archivedChatsByRideId;
          const nextHistory = [finalized, ...state.rideHistory.filter((r) => r.id !== finalized.id)];

          if (result.decision.type === 'PROMOTE_NEXT_RIDE') {
            return {
              activeRide: result.nextSlots.activeRide,
              nextRide: null,
              queuedPreviewRide: null,
              nextRideNotice: null,
              promotedFromRideIds: result.nextPromotedFromRideIds,
              archivedChatsByRideId: archived,
              chatMessages: state.nextRideChatMessages,
              unreadChatCount: state.nextRideUnreadChatCount,
              nextRideChatMessages: [],
              nextRideUnreadChatCount: 0,
              riderTyping: false,
              rideHistory: nextHistory,
            };
          }

          if (result.decision.type === 'SKIP_CANCELLED_TO_HOME') {
            return {
              activeRide: null,
              nextRide: null,
              queuedPreviewRide: null,
              nextRideNotice: result.decision.reasonMessage,
              promotedFromRideIds: result.nextPromotedFromRideIds,
              archivedChatsByRideId: archived,
              chatMessages: [],
              unreadChatCount: 0,
              nextRideChatMessages: [],
              nextRideUnreadChatCount: 0,
              riderTyping: false,
              rideHistory: nextHistory,
            };
          }

          return {
            activeRide: null,
            nextRide: null,
            queuedPreviewRide: null,
            nextRideNotice: null,
            promotedFromRideIds: result.nextPromotedFromRideIds,
            archivedChatsByRideId: archived,
            chatMessages: [],
            unreadChatCount: 0,
            nextRideChatMessages: [],
            nextRideUnreadChatCount: 0,
            riderTyping: false,
            rideHistory: nextHistory,
          };
        });

        if (result.decision.type === 'PROMOTE_NEXT_RIDE') {
          return {
            outcome: 'PROMOTED' as const,
            finalizedRide: finalized,
            promotedRide: result.decision.promotedRide,
          };
        }
        if (result.decision.type === 'SKIP_CANCELLED_TO_HOME') {
          get().showToast(result.decision.reasonMessage, 'warning');
          return {
            outcome: 'CANCELLED_TO_HOME' as const,
            finalizedRide: finalized,
            promotedRide: null,
            reasonMessage: result.decision.reasonMessage,
          };
        }
        if (result.decision.type === 'PROMPT_SCHEDULED_RIDE') {
          return {
            outcome: 'PROMPT_SCHEDULED' as const,
            finalizedRide: finalized,
            promotedRide: null,
            scheduledRide: result.decision.scheduledRide,
          };
        }
        return {
          outcome: 'HOME' as const,
          finalizedRide: finalized,
          promotedRide: null,
        };
      })();
      advancePromise = p;
      return p.finally(() => {
        if (advancePromise === p) {
          advancePromise = null;
        }
      });
    },

    async finishCompletedRide() {
      const res = await get().advanceAfterPayment();
      return res.finalizedRide;
    },

    async rateRider(rating, tags, comment, keepForSettlement) {
      const active = get().activeRide;
      if (!active) return;
      if (keepForSettlement) {
        if (active.paymentStatus !== 'completed' || active.receiptFinalized === false) throw new Error('PAYMENT_PENDING');
        if (get().isOffline) {
          get().enqueueAction({ type: 'RATE_RIDER', payload: { rideId: active.id, rating, tags: tags.join('|'), comment: comment ?? '', keepForSettlement: Boolean(keepForSettlement) } });
        } else {
          await apiService.rides.rateRider(active.id, rating, tags, comment, true);
        }
        set(state => ({ activeRide: state.activeRide?.id === active.id
          ? { ...state.activeRide, riderRatingGiven: rating, riderFeedbackTags: tags, riderComment: comment }
          : state.activeRide }));
        return;
      }
      if (get().isOffline) {
        get().enqueueAction({
          type: 'RATE_RIDER',
          payload: { rideId: active.id, rating, tags: tags.join('|'), comment: comment ?? '', keepForSettlement: Boolean(keepForSettlement) },
        });
        set((state) => ({
          activeRide: null,
          queuedPreviewRide: null,
          rideHistory: [
            { ...active, riderRatingGiven: rating, riderFeedbackTags: tags, riderComment: comment },
            ...state.rideHistory,
          ],
        }));
        return;
      }
      const rated = await apiService.rides.rateRider(active.id, rating, tags, comment);
      set((state) => ({
        activeRide: null,
        queuedPreviewRide: null,
        chatMessages: [],
        unreadChatCount: 0,
        rideHistory: [rated, ...state.rideHistory.filter((r) => r.id !== rated.id)],
      }));
    },

    async cancelActiveRide(reason, isNoShow = false) {
      const active = get().activeRide;
      if (!active) return null;
      const cancelled = await apiService.rides.cancelRide(active.id, reason, isNoShow);
      if (active.scheduledRideId) {
        const schedId = active.scheduledRideId;
        await cancelRideReminders(get().scheduledNotificationIdsByRide[schedId]);
        if (!isNoShow) {
          try {
            await schedulingApi.releaseRide({
              rideId: schedId,
              driverId: get().driver?.id ?? 'drv_unknown',
              reason: 'other',
              note: reason,
              idempotencyKey: createUniqueId(`rel_${schedId}`),
            });
          } catch {
            // Best-effort sync
          }
        }
        set((state) => ({
          scheduledRides: state.scheduledRides.map((r) => {
            if (r.id !== schedId) return r;
            try {
              return transitionScheduledRideStatus(
                r,
                isNoShow ? 'CANCELLED_BY_RIDER' : 'RELEASED',
                { reason },
              );
            } catch {
              return { ...r, status: isNoShow ? 'CANCELLED_BY_RIDER' : 'RELEASED', statusReason: reason };
            }
          }),
        }));
      }
      set((state) => ({
        activeRide: null,
        queuedPreviewRide: null,
        archivedChatsByRideId:
          state.chatMessages.length > 0
            ? { ...state.archivedChatsByRideId, [active.id]: state.chatMessages }
            : state.archivedChatsByRideId,
        chatMessages: [],
        unreadChatCount: 0,
        riderTyping: false,
        rideHistory: [cancelled, ...state.rideHistory.filter((r) => r.id !== cancelled.id)],
      }));
      return cancelled;
    },

    clearActiveRide: () =>
      set({
        activeRide: null,
        nextRide: null,
        nextRideNotice: null,
        incomingRide: null,
        incomingRequests: [],
        queuedPreviewRide: null,
        nextRideChatMessages: [],
        nextRideUnreadChatCount: 0,
      }),

    async loadChat(rideId) {
      const sched = get().scheduledRides.find((r) => r.id === rideId);
      const archived = get().archivedChatsByRideId[rideId];
      if (isChatReadOnly(get().activeRide, rideId, sched) && archived) {
        set({ chatMessages: archived, unreadChatCount: 0, riderTyping: false });
        return;
      }
      const fetched = await chatApi.getMessages(rideId);
      set((state) => {
        const localForRide = state.chatMessages.filter((m) => m.rideId === rideId);
        const merged = [...fetched];
        for (const existing of localForRide) {
          if (
            !merged.some(
              (m) =>
                m.id === existing.id ||
                (existing.clientMessageId && m.clientMessageId === existing.clientMessageId),
            )
          ) {
            merged.push(existing);
          }
        }
        return { chatMessages: merged, unreadChatCount: 0, riderTyping: false };
      });
    },

    async sendChat(rideId, text, options) {
      const clean = text.trim();
      if (!clean) return;
      const sched = get().scheduledRides.find((r) => r.id === rideId);
      if (isChatReadOnly(get().activeRide, rideId, sched)) {
        return;
      }

      const clientMsgId = createUniqueId('chat_tmp');
      if (get().isOffline) {
        const queuedMsg = {
          id: clientMsgId,
          clientMessageId: clientMsgId,
          rideId,
          sender: 'driver' as const,
          text: clean,
          createdAt: new Date().toISOString(),
          read: true,
          deliveryStatus: 'queued' as const,
        };
        set((state) => ({
          chatMessages: [...state.chatMessages, queuedMsg],
        }));
        return;
      }

      const optimistic = {
        id: clientMsgId,
        clientMessageId: clientMsgId,
        rideId,
        sender: 'driver' as const,
        text: clean,
        createdAt: new Date().toISOString(),
        read: true,
        deliveryStatus: 'sending' as const,
      };
      set((state) => ({
        chatMessages: [...state.chatMessages, optimistic],
      }));

      try {
        const sent = await chatApi.sendMessage(rideId, clean, {
          ...options,
          clientMessageId: clientMsgId,
        });
        set((state) => ({
          chatMessages: state.chatMessages.map((m) =>
            m.id === clientMsgId ? { ...sent, clientMessageId: clientMsgId, deliveryStatus: 'sent' } : m,
          ),
        }));
        const delivery = await chatApi.checkDelivery(rideId, sent.id);
        set((state) => ({
          chatMessages: state.chatMessages.map((m) =>
            m.id === sent.id ? { ...m, deliveryStatus: delivery } : m,
          ),
        }));

        if (
          process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
          isDemoMode() &&
          typeof chatApi.generateRiderReply === 'function' &&
          !isChatReadOnly(get().activeRide, rideId, sched)
        ) {
          set({ riderTyping: true });
          const reply = await chatApi.generateRiderReply(rideId, clean);
          if (reply && !isChatReadOnly(get().activeRide, rideId, sched)) {
            set((state) => ({
              riderTyping: false,
              chatMessages: state.chatMessages.some((m) => m.id === reply.id)
                ? state.chatMessages
                : [...state.chatMessages, reply],
              unreadChatCount: state.unreadChatCount + 1,
            }));
            get().showToast(`${get().activeRide?.rider.name ?? 'Rider'}: ${reply.text}`, 'info');
            try {
              await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch {
              // Ignore haptics unavailability in test/unsupported devices
            }
          } else {
            set({ riderTyping: false });
          }
        }
      } catch {
        set({ riderTyping: false });
        set((state) => ({
          chatMessages: state.chatMessages.map((m) =>
            m.id === clientMsgId
              ? {
                  ...m,
                  deliveryStatus: 'failed',
                  errorMessage: 'Not delivered. Tap retry.',
                }
              : m,
          ),
        }));
      }
    },

    async retryChatMessage(rideId, messageId) {
      const target = get().chatMessages.find((m) => m.id === messageId);
      if (!target || target.sender !== 'driver') return;
      if (target.deliveryStatus === 'sending' || target.deliveryStatus === 'sent' || target.deliveryStatus === 'delivered' || target.deliveryStatus === 'read') {
        return;
      }
      const sched = get().scheduledRides.find((r) => r.id === rideId);
      if (isChatReadOnly(get().activeRide, rideId, sched) || get().isOffline) return;

      const idempotencyKey = target.clientMessageId ?? target.id;
      set((state) => ({
        chatMessages: state.chatMessages.map((m) =>
          m.id === messageId
            ? { ...m, deliveryStatus: 'sending', errorMessage: undefined }
            : m,
        ),
      }));
      try {
        const sent = await chatApi.sendMessage(rideId, target.text, {
          clientMessageId: idempotencyKey,
        });
        set((state) => ({
          chatMessages: state.chatMessages.map((m) =>
            m.id === messageId
              ? { ...sent, clientMessageId: idempotencyKey, deliveryStatus: 'sent' }
              : m,
          ),
        }));
        const delivery = await chatApi.checkDelivery(rideId, sent.id);
        set((state) => ({
          chatMessages: state.chatMessages.map((m) =>
            m.id === sent.id ? { ...m, deliveryStatus: delivery } : m,
          ),
        }));
      } catch {
        set((state) => ({
          chatMessages: state.chatMessages.map((m) =>
            m.id === messageId
              ? { ...m, deliveryStatus: 'failed', errorMessage: 'Still unable to send.' }
              : m,
          ),
        }));
      }
    },

    async flushQueuedChatMessages(rideId) {
      if (get().isOffline) return;
      const queued = get().chatMessages.filter(
        (m) => m.deliveryStatus === 'queued' && (!rideId || m.rideId === rideId),
      );
      for (const msg of queued) {
        const sched = get().scheduledRides.find((r) => r.id === msg.rideId);
        if (!isChatReadOnly(get().activeRide, msg.rideId, sched)) {
          await get().retryChatMessage(msg.rideId, msg.id);
        }
      }
    },

    markChatRead: () => set({ unreadChatCount: 0 }),
  };
};
