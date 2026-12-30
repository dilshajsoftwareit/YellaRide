import { rideVehicleType } from '../store/rideVehicle';
import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';

import { DISPATCH_THROTTLE_POLICY, isDemoMode } from '../config/policy';
import { isMockBackend } from '../services/api';
import { socketClient } from '../services/socket/socketClient';
import { useAppStore } from '../store/useAppStore';
import { deriveWalletState, useWalletPrototypeStore } from '../store/walletPrototypeStore';
import { RideStatus } from '../types';
import { evaluateDriverOnlineAvailability } from '../utils/goOnlineAvailability';
import { canAddSharedPassenger, evaluateOfferThrottle } from '../utils/rideStateMachine';
import { isVehicleEligibleForShared } from '../utils/fare';

export function useRideStream() {
  const { t } = useTranslation();
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const tokens = useAppStore((s) => s.tokens);
  const driver = useAppStore((s) => s.driver);
  const isOnline = Boolean(driver?.isOnline);
  const activeRide = useAppStore((s) => s.activeRide);
  const nextRide = useAppStore((s) => s.nextRide);
  const incomingRide = useAppStore((s) => s.incomingRide);
  const lastOfferAtMs = useAppStore((s) => s.lastOfferAtMs);
  const lastAcceptedAtMs = useAppStore((s) => s.lastAcceptedAtMs);
  const lastDeclinedAtMs = useAppStore((s) => s.lastDeclinedAtMs);
  const hasActiveRide = Boolean(activeRide);
  const hasNextRide = Boolean(nextRide);
  const hasIncomingRide = Boolean(incomingRide);
  const requestsSeenToday = useAppStore((s) => s.requestsSeenToday);
  const vehicleType = useAppStore(rideVehicleType);
  const acceptSharedRides = useAppStore((s) => s.acceptSharedRides);
  const isOffline = useAppStore((s) => s.isOffline);
  const setIncomingRide = useAppStore((s) => s.setIncomingRide);
  const markNextRideCancelled = useAppStore((s) => s.markNextRideCancelled);
  const receiveNextRideChatMessage = useAppStore((s) => s.receiveNextRideChatMessage);
  const setOnline = useAppStore((s) => s.setOnline);
  const triggerSimulatedRequest = useAppStore((s) => s.triggerSimulatedRequest);
  const triggerSharedJoinOffer = useAppStore((s) => s.triggerSharedJoinOffer);
  const receiveSharedJoinOffer = useAppStore((s) => s.receiveSharedJoinOffer);
  const showToast = useAppStore((s) => s.showToast);
  const walletBalances = useWalletPrototypeStore((s) => s.balances);
  const walletConfig = useWalletPrototypeStore((s) => s.config);
  const demoControls = useWalletPrototypeStore((s) => s.demoControls);
  const walletMode = deriveWalletState(walletBalances, walletConfig, demoControls).mode;
  const duesPaise = walletBalances.duesPaise;
  const duesHardLimitPaise = walletConfig.duesHardLimitPaise;

  const availability = evaluateDriverOnlineAvailability({
    isOffline,
    kycStatus: driver?.kycStatus,
    trainingCompleted: driver?.trainingCompleted,
    walletMode,
    duesPaise,
    duesHardLimitPaise,
  });

  useEffect(() => {
    if (isOnline && !availability.canReceiveRides) {
      void setOnline(false).catch(() => undefined);
      if (availability.reasonMessage) {
        showToast(availability.reasonMessage, 'warning');
      }
    }
  }, [
    availability.canReceiveRides,
    availability.reasonMessage,
    isOnline,
    setOnline,
    showToast,
  ]);

  useEffect(() => {
    if (!isAuthenticated || (!isMockBackend() && !tokens?.accessToken)) {
      socketClient.disconnect();
      return;
    }

    socketClient.connect(process.env.EXPO_PUBLIC_WS_URL, tokens?.accessToken);

    const unsubReq = socketClient.on('ride.request', (ride) => {
      setIncomingRide(ride);
    });

    const unsubUpdate = socketClient.on('ride.updated', update => {
      const previous = useAppStore.getState().activeRide;
      useAppStore.getState().receiveRideStopUpdate(update);
      const current = useAppStore.getState().activeRide;
      if (previous && current && previous.id === current.id &&
          previous.routeRevision !== current.routeRevision &&
          current.stops?.some(stop => !previous.stops?.some(old => old.id === stop.id))) {
        showToast(t('ride.passengerRouteUpdated'), 'info');
      }
    });

    const unsubSharedJoin = socketClient.on('ride.shared_join', (offer) => {
      receiveSharedJoinOffer(offer);
    });

    const unsubCancel = socketClient.on('ride.cancelled', (payload) => {
      const queued = useAppStore.getState().nextRide;
      if (queued && (!payload.rideId || payload.rideId === queued.id)) {
        markNextRideCancelled(payload.reason, payload.rideId);
      }
      showToast(`Ride cancelled: ${payload.reason}`, 'warning');
    });

    const unsubChat = socketClient.on('chat.message', (msg) => {
      const queued = useAppStore.getState().nextRide;
      if (queued && msg.rideId === queued.id && msg.sender === 'rider') {
        receiveNextRideChatMessage(msg);
      }
    });

    return () => {
      unsubReq();
      unsubUpdate();
      unsubSharedJoin();
      unsubCancel();
      unsubChat();
      socketClient.disconnect();
    };
  }, [
    isAuthenticated,
    tokens?.accessToken,
    setIncomingRide,
    receiveSharedJoinOffer,
    markNextRideCancelled,
    receiveNextRideChatMessage,
    showToast,
    t,
  ]);

  useEffect(() => {
    if (
      !isDemoMode() ||
      !isMockBackend() ||
      !isOnline ||
      !availability.canReceiveRides ||
      hasIncomingRide
    ) {
      return;
    }

    // Shared ride in progress: automatically receive mid-way passenger join requests when seats & cooldown allow
    if (
      activeRide?.rideMode === 'shared' &&
      activeRide.status === RideStatus.STARTED &&
      activeRide.sharedRide &&
      canAddSharedPassenger(activeRide.sharedRide, 1) &&
      !activeRide.sharedRide.pendingJoinOffer
    ) {
      const nowMs = Date.now();
      const waitAccept =
        lastAcceptedAtMs !== null
          ? Math.max(0, DISPATCH_THROTTLE_POLICY.OFFER_COOLDOWN_AFTER_ACCEPT_MS - (nowMs - lastAcceptedAtMs))
          : 0;
      const lastAct = Math.max(lastOfferAtMs ?? -Infinity, lastDeclinedAtMs ?? -Infinity);
      const waitGap = Number.isFinite(lastAct)
        ? Math.max(0, DISPATCH_THROTTLE_POLICY.MIN_GAP_BETWEEN_OFFERS_MS - (nowMs - lastAct))
        : 0;
      const minMs = DISPATCH_THROTTLE_POLICY.DEMO_OFFER_MIN_INTERVAL_MS;
      const maxMs = DISPATCH_THROTTLE_POLICY.DEMO_OFFER_MAX_INTERVAL_MS;
      const jitterMs = minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
      const delayMs = Math.max(jitterMs, waitAccept, waitGap);

      const joinTimer = setTimeout(() => {
        triggerSharedJoinOffer();
      }, delayMs);
      return () => clearTimeout(joinTimer);
    }

    if (hasActiveRide && hasNextRide) {
      return;
    }

    const throttle = evaluateOfferThrottle({
      activeRide,
      nextRide,
      incomingRide,
      lastOfferAtMs,
      lastAcceptedAtMs,
      lastDeclinedAtMs,
    });
    // Never schedule random solo/new offers during a shared trip or before solo trip starts
    if (
      !throttle.allowed &&
      (throttle.reason === 'shared_in_progress' ||
        throttle.reason === 'solo_not_near_end' ||
        throttle.reason === 'queue_full' ||
        throttle.reason === 'incoming_active')
    ) {
      return;
    }

    const minMs = DISPATCH_THROTTLE_POLICY.DEMO_OFFER_MIN_INTERVAL_MS;
    const maxMs = DISPATCH_THROTTLE_POLICY.DEMO_OFFER_MAX_INTERVAL_MS;
    const jitterMs = minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
    const delayMs = Math.max(jitterMs, throttle.retryAfterMs);

    const timer = setTimeout(() => {
      const sharedEligible =
        acceptSharedRides && isVehicleEligibleForShared(vehicleType);
      const offerShared = sharedEligible && (requestsSeenToday + 1) % 3 === 0;
      void triggerSimulatedRequest({ forceMode: offerShared ? 'shared' : 'solo' }).catch(
        () => undefined,
      );
    }, delayMs);
    return () => clearTimeout(timer);
  }, [
    availability.canReceiveRides,
    isOnline,
    activeRide,
    nextRide,
    incomingRide,
    hasActiveRide,
    hasNextRide,
    hasIncomingRide,
    acceptSharedRides,
    vehicleType,
    requestsSeenToday,
    lastOfferAtMs,
    lastAcceptedAtMs,
    lastDeclinedAtMs,
    triggerSimulatedRequest,
    triggerSharedJoinOffer,
  ]);
}
