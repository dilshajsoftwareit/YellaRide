import { PerformanceScreen } from '../screens/account/PerformanceScreen';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import { AboutScreen } from '../screens/account/AboutScreen';
import { PaymentQrScreen, LegalScreen } from '../screens/account/AccountExtrasScreen';
import { AccountScreen } from '../screens/account/AccountScreen';
import { ChangeVehicleScreen } from '../screens/account/ChangeVehicleScreen';
import { DigitalIdScreen } from '../screens/account/DigitalIdScreen';
import { EditProfileScreen } from '../screens/account/EditProfileScreen';
import { MyDocumentsScreen } from '../screens/account/MyDocumentsScreen';
import { RatingsScreen } from '../screens/account/RatingsScreen';
import { SettingsScreen } from '../screens/account/SettingsScreen';
import { SubscriptionScreen } from '../screens/account/SubscriptionScreen';
import { SupportScreen } from '../screens/account/SupportScreen';
import { SystemStatesPreviewScreen } from '../screens/account/SystemStatesPreviewScreen';
import { TicketDetailScreen } from '../screens/account/TicketDetailScreen';
import { DigiLockerKycScreen, LegacyIdentityRedirect } from '../screens/kyc/DigiLockerKycScreen';
import { RcTallyScreen } from '../screens/kyc/RcTallyScreen';
import { RcUploadScreen } from '../screens/kyc/RcUploadScreen';
import { VehicleDetailsScreen } from '../screens/kyc/VehicleDetailsScreen';
import { VehiclePhotosScreen } from '../screens/kyc/VehiclePhotosScreen';
import { AccountStackParamList } from './types';

const Stack = createNativeStackNavigator<AccountStackParamList>();

export function AccountStack() {
  return (
    <Stack.Navigator initialRouteName="Account" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Account" component={AccountScreen} />
      <Stack.Screen name="PaymentQr" component={PaymentQrScreen} />
      <Stack.Screen name="Legal" component={LegalScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="Subscription" component={SubscriptionScreen} />
      <Stack.Screen name="DigitalId" component={DigitalIdScreen} />
      <Stack.Screen name="MyDocuments" component={MyDocumentsScreen} />
      <Stack.Screen name="ChangeVehicle" component={ChangeVehicleScreen} />
      <Stack.Screen name="Ratings" component={RatingsScreen} />
      <Stack.Screen name="Performance" component={PerformanceScreen} />
      <Stack.Screen name="Support" component={SupportScreen} />
      <Stack.Screen name="TicketDetail" component={TicketDetailScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="About" component={AboutScreen} />
      {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' ? (
        <Stack.Screen name="SystemStatesPreview" component={SystemStatesPreviewScreen} />
      ) : null}
      <Stack.Screen name="IdentityVerification" component={DigiLockerKycScreen} />
      <Stack.Screen name="AadhaarEntry" component={LegacyIdentityRedirect} />
      <Stack.Screen name="AadhaarResult" component={LegacyIdentityRedirect} />
      <Stack.Screen name="PanEntry" component={LegacyIdentityRedirect} />
      <Stack.Screen name="PanResult" component={LegacyIdentityRedirect} />
      <Stack.Screen name="DrivingLicenceEntry" component={LegacyIdentityRedirect} />
      <Stack.Screen name="DrivingLicenceResult" component={LegacyIdentityRedirect} />
      <Stack.Screen name="VehicleDetails" component={VehicleDetailsScreen} />
      <Stack.Screen name="RcUpload" component={RcUploadScreen} />
      <Stack.Screen name="RcTally" component={RcTallyScreen} />
      <Stack.Screen name="VehiclePhotos" component={VehiclePhotosScreen} />
    </Stack.Navigator>
  );
}
