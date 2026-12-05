import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import { ActiveTripScreen } from '../screens/ride/ActiveTripScreen';
import { ArrivedScreen } from '../screens/ride/ArrivedScreen';
import { CallScreen } from '../screens/ride/CallScreen';
import { CancelledScreen } from '../screens/ride/CancelledScreen';
import { ChatScreen } from '../screens/ride/ChatScreen';
import { NavigateToPickupScreen } from '../screens/ride/NavigateToPickupScreen';
import { PaymentScreen } from '../screens/ride/PaymentScreen';
import { TripCompletedScreen } from '../screens/ride/TripCompletedScreen';
import { VerifyRideScreen } from '../screens/ride/VerifyRideScreen';
import { useAppStore } from '../store/useAppStore';
import { RideStatus } from '../types';
import { RideOverlayStackParamList } from './types';

const Stack = createNativeStackNavigator<RideOverlayStackParamList>();

function resolveInitialRideRoute(): keyof RideOverlayStackParamList {
  const ride = useAppStore.getState().activeRide;
  if (!ride) return 'NavigateToPickup';
  switch (ride.status) {
    case RideStatus.ARRIVED:
      return 'Arrived';
    case RideStatus.STARTED:
      return 'ActiveTrip';
    case RideStatus.COMPLETED:
      return ride.paymentStatus === 'completed' ? 'Payment' : 'TripCompleted';
    default:
      return 'NavigateToPickup';
  }
}

export function RideOverlayStack() {
  const initialRoute = resolveInitialRideRoute();

  return (
    <Stack.Navigator initialRouteName={initialRoute} screenOptions={{ headerShown: false }}>
      <Stack.Screen name="NavigateToPickup" component={NavigateToPickupScreen} />
      <Stack.Screen name="Arrived" component={ArrivedScreen} />
      <Stack.Screen name="VerifyRide" component={VerifyRideScreen} />
      <Stack.Screen name="ActiveTrip" component={ActiveTripScreen} />
      <Stack.Screen name="TripCompleted" component={TripCompletedScreen} />
      <Stack.Screen name="Payment" component={PaymentScreen} />
      <Stack.Screen name="Cancelled" component={CancelledScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="Call" component={CallScreen} />
    </Stack.Navigator>
  );
}
