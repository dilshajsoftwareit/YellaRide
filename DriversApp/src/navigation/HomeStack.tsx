import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import { HomeScreen } from '../screens/home/HomeScreen';
import { NotificationsScreen } from '../screens/home/NotificationsScreen';
import { OnlineRidesScreen } from '../screens/home/OnlineRidesScreen';
import { OffersScreen } from '../screens/rewards/OffersScreen';
import { ReferralScreen } from '../screens/rewards/ReferralScreen';
import { RewardsScreen } from '../screens/rewards/RewardsScreen';
import { StreaksScreen } from '../screens/rewards/StreaksScreen';
import { EmergencyContactsScreen } from '../screens/safety/EmergencyContactsScreen';
import { SafetyCentreScreen } from '../screens/safety/SafetyCentreScreen';
import { HomeStackParamList } from './types';

const Stack = createNativeStackNavigator<HomeStackParamList>();

export function HomeStack() {
  return (
    <Stack.Navigator initialRouteName="Home" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="OnlineRides" component={OnlineRidesScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Rewards" component={RewardsScreen} />
      <Stack.Screen name="Streaks" component={StreaksScreen} />
      <Stack.Screen name="Offers" component={OffersScreen} />
      <Stack.Screen name="Referral" component={ReferralScreen} />
      <Stack.Screen name="EmergencyContacts" component={EmergencyContactsScreen} />
      <Stack.Screen name="SafetyCentre" component={SafetyCentreScreen} />
    </Stack.Navigator>
  );
}
