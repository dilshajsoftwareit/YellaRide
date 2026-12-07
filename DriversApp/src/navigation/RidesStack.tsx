import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import { RidesScreen } from '../screens/rides/RidesScreen';
import { TripDetailScreen } from '../screens/rides/TripDetailScreen';
import { RidesStackParamList } from './types';

const Stack = createNativeStackNavigator<RidesStackParamList>();

export function RidesStack() {
  return (
    <Stack.Navigator initialRouteName="Rides" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Rides" component={RidesScreen} />
      <Stack.Screen name="TripDetail" component={TripDetailScreen} />
    </Stack.Navigator>
  );
}
