import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  Theme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as Notifications from 'expo-notifications';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useRideStream } from '../hooks/useRideStream';
import { useTheme } from '../hooks/useTheme';
import { SplashScreen } from '../screens/auth/SplashScreen';
import { SOSScreen } from '../screens/safety/SOSScreen';
import { StateScreen } from '../screens/system/StateScreen';
import { schedulingApi } from '../services/scheduling';
import { useAppStore } from '../store/useAppStore';
import { RideStatus } from '../types';
import { AuthStack } from './AuthStack';
import { navigationLinking } from './linking';
import { MainTabs } from './MainTabs';
import { navigationRef } from './navigationRef';
import { OnboardingStack } from './OnboardingStack';
import { consumeHandledActiveRideId } from './rideNavigation';
import { RideOverlayStack } from './RideOverlayStack';
import { RootStackParamList } from './types';

export { navigationRef };

const Stack = createNativeStackNavigator<RootStackParamList>();

type ResumableRideScreen =
  'NavigateToPickup' | 'Arrived' | 'ActiveTrip' | 'TripCompleted' | 'Payment';

function getRideScreenForStatus(
  status: RideStatus,
  paymentCompleted: boolean,
): ResumableRideScreen {
  switch (status) {
    case RideStatus.ARRIVED:
      return 'Arrived';
    case RideStatus.STARTED:
      return 'ActiveTrip';
    case RideStatus.COMPLETED:
      return paymentCompleted ? 'Payment' : 'TripCompleted';
    default:
      return 'NavigateToPickup';
  }
}

export function RootNavigator() {
  useRideStream();
  const { colors, mode } = useTheme();
  const navTheme: Theme = {
    ...(mode === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(mode === 'dark' ? DarkTheme : DefaultTheme).colors,
      background: colors.background,
      card: colors.background,
      border: colors.glassBorder,
      primary: colors.primary,
      text: colors.textPrimary,
    },
  };

  const isHydrated = useAppStore((s) => s.isHydrated);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const driver = useAppStore((s) => s.driver);
  const activeRide = useAppStore((s) => s.activeRide);
  const systemBlock = useAppStore((s) => s.systemBlock);
  const evaluateScheduledRemindersNow = useAppStore((s) => s.evaluateScheduledRemindersNow);
  const recalculateScheduledRemindersOnResume = useAppStore(
    (s) => s.recalculateScheduledRemindersOnResume,
  );
  const showToast = useAppStore((s) => s.showToast);
  const [navReady, setNavReady] = useState(false);
  const prevRideIdRef = useRef<string | null>(null);
  const pendingDeepLinkRideIdRef = useRef<string | null>(null);

  const isApproved =
    Boolean(isAuthenticated) &&
    driver?.kycStatus === 'APPROVED' &&
    Boolean(driver?.trainingCompleted);

  const handleScheduledNotificationTap = useCallback(
    async (rideId: string) => {
      const state = useAppStore.getState();
      if (!state.isAuthenticated || !state.driver) {
        pendingDeepLinkRideIdRef.current = null;
        return;
      }
      if (!navReady || !navigationRef.isReady() || !isApproved) {
        pendingDeepLinkRideIdRef.current = rideId;
        return;
      }
      const inStore =
        state.scheduledRides.find((r) => r.id === rideId) ??
        state.scheduledOffers.find((r) => r.id === rideId);
      const fetched = inStore ?? (await schedulingApi.getRide(rideId).catch(() => null));
      if (!fetched) {
        showToast('This scheduled ride is no longer available.', 'warning');
        navigationRef.navigate('Main', {
          screen: 'ScheduledTab',
          params: { screen: 'ScheduledRides' },
        });
        return;
      }
      navigationRef.navigate('Main', {
        screen: 'ScheduledTab',
        params: {
          screen: 'ScheduledRideDetail',
          params: { rideId, fromNotification: true },
          initial: false,
        },
      });
    },
    [isApproved, navReady, showToast],
  );

  useEffect(() => {
    if (!isHydrated || !isApproved || !navReady) return;
    if (pendingDeepLinkRideIdRef.current) {
      const targetId = pendingDeepLinkRideIdRef.current;
      pendingDeepLinkRideIdRef.current = null;
      void handleScheduledNotificationTap(targetId);
    }
  }, [handleScheduledNotificationTap, isApproved, isHydrated, navReady]);

  useEffect(() => {
    let active = true;
    void Notifications.getLastNotificationResponseAsync()
      .then((resp) => {
        if (!active || !resp) return;
        const data = resp.notification.request.content.data as
          | { type?: string; rideId?: string }
          | undefined;
        if (data?.type === 'scheduled_ride' && data.rideId) {
          void handleScheduledNotificationTap(data.rideId);
        }
      })
      .catch(() => undefined);

    const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
      const data = resp.notification.request.content.data as
        | { type?: string; rideId?: string }
        | undefined;
      if (data?.type === 'scheduled_ride' && data.rideId) {
        void handleScheduledNotificationTap(data.rideId);
      }
    });

    return () => {
      active = false;
      sub.remove();
    };
  }, [handleScheduledNotificationTap]);

  useEffect(() => {
    if (!isHydrated || !isApproved) return;
    evaluateScheduledRemindersNow();
    const timer = setInterval(() => {
      evaluateScheduledRemindersNow();
    }, 30_000);
    const appSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        evaluateScheduledRemindersNow();
        void recalculateScheduledRemindersOnResume();
      }
    });
    return () => {
      clearInterval(timer);
      appSub.remove();
    };
  }, [evaluateScheduledRemindersNow, isApproved, isHydrated, recalculateScheduledRemindersOnResume]);

  useEffect(() => {
    if (!isHydrated || !isApproved || !navReady || !navigationRef.isReady()) return;

    const currentRoute = navigationRef.getCurrentRoute()?.name;
    const currentId = activeRide?.id ?? null;

    if (currentId && prevRideIdRef.current !== currentId && activeRide) {
      prevRideIdRef.current = currentId;
      if (consumeHandledActiveRideId(currentId)) {
        return;
      }
      const targetScreen = getRideScreenForStatus(
        activeRide.status,
        activeRide.paymentStatus === 'completed',
      );
      navigationRef.navigate('RideFlow', { screen: targetScreen });
      return;
    }

    if (!currentId && prevRideIdRef.current !== null) {
      prevRideIdRef.current = null;
      if (currentRoute !== 'Cancelled') {
        navigationRef.navigate('Main', { screen: 'HomeTab', params: { screen: 'Home' } });
      }
    }
  }, [isHydrated, isApproved, navReady, activeRide]);

  if (!isHydrated) {
    return <SplashScreen />;
  }

  if (systemBlock !== 'none') {
    return <StateScreen type={systemBlock} />;
  }

  return (
    <NavigationContainer
      theme={navTheme}
      ref={navigationRef}
      linking={navigationLinking}
      onReady={() => setNavReady(true)}
    >
      <Stack.Navigator
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
      >
        {!isAuthenticated ? (
          <Stack.Screen name="Auth" component={AuthStack} />
        ) : !isApproved ? (
          <Stack.Screen name="Onboarding" component={OnboardingStack} />
        ) : (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen
              name="RideFlow"
              component={RideOverlayStack}
              options={{ presentation: 'fullScreenModal' }}
            />
            <Stack.Screen name="SOS" component={SOSScreen} options={{ presentation: 'modal' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
