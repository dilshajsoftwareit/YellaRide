import { useEffect } from 'react';

import { isDemoMode } from '../config/policy';
import { isMockBackend } from '../services/api';
import { socketClient } from '../services/socket/socketClient';
import { useAppStore } from '../store/useAppStore';
import { deriveWalletState, useWalletPrototypeStore } from '../store/walletPrototypeStore';
import { evaluateDriverOnlineAvailability } from '../utils/goOnlineAvailability';

export function useRideStream() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const tokens = useAppStore((s) => s.tokens);
  const driver = useAppStore((s) => s.driver);
  const isOnline = Boolean(driver?.isOnline);
  const hasActiveRide = useAppStore((s) => Boolean(s.activeRide));
  const hasNextRide = useAppStore((s) => Boolean(s.nextRide));
  const hasIncomingRide = useAppStore((s) => Boolean(s.incomingRide));
  const isOffline = useAppStore((s) => s.isOffline);
  const setIncomingRide = useAppStore((s) => s.setIncomingRide);
  const markNextRideCancelled = useAppStore((s) => s.markNextRideCancelled);
  const receiveNextRideChatMessage = useAppStore((s) => s.receiveNextRideChatMessage);
  const setOnline = useAppStore((s) => s.setOnline);
  const triggerSimulatedRequest = useAppStore((s) => s.triggerSimulatedRequest);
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
      void setOnline(false);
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
    if (!isAuthenticated) {
      socketClient.disconnect();
      return;
    }

    socketClient.connect(process.env.EXPO_PUBLIC_WS_URL, tokens?.accessToken);

    const unsubReq = socketClient.on('ride.request', (ride) => {
      setIncomingRide(ride);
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
      unsubCancel();
      unsubChat();
      socketClient.disconnect();
    };
  }, [
    isAuthenticated,
    tokens?.accessToken,
    setIncomingRide,
    markNextRideCancelled,
    receiveNextRideChatMessage,
    showToast,
  ]);

  useEffect(() => {
    if (
      !isDemoMode() ||
      !isMockBackend() ||
      !isOnline ||
      !availability.canReceiveRides ||
      (hasActiveRide && hasNextRide) ||
      hasIncomingRide
    ) {
      return;
    }
    const timer = setTimeout(() => {
      void triggerSimulatedRequest();
    }, 9000);
    return () => clearTimeout(timer);
  }, [
    availability.canReceiveRides,
    isOnline,
    hasActiveRide,
    hasNextRide,
    hasIncomingRide,
    triggerSimulatedRequest,
  ]);
}
