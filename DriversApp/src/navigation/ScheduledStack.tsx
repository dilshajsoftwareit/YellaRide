import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import { CallScreen } from '../screens/ride/CallScreen';
import { ChatScreen } from '../screens/ride/ChatScreen';
import { ScheduledRideDetailScreen } from '../screens/scheduled/ScheduledRideDetailScreen';
import { ScheduledRidesScreen } from '../screens/scheduled/ScheduledRidesScreen';
import { ScheduledStackParamList } from './types';

const Stack = createNativeStackNavigator<ScheduledStackParamList>();

export function ScheduledStack() {
  return (
    <Stack.Navigator initialRouteName="ScheduledRides" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ScheduledRides" component={ScheduledRidesScreen} />
      <Stack.Screen name="ScheduledRideDetail" component={ScheduledRideDetailScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="Call" component={CallScreen} />
    </Stack.Navigator>
  );
}
