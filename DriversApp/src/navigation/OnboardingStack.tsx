import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { ManualRcUploadRoute, ManualRcTallyRoute, ManualVehiclePhotosRoute } from '../screens/kyc/ManualLegacyVehicleRoutes';

import { DigiLockerKycScreen, LegacyIdentityRedirect } from '../screens/kyc/DigiLockerKycScreen';
import { KycApprovedScreen } from '../screens/kyc/KycApprovedScreen';
import { KycHubScreen } from '../screens/kyc/KycHubScreen';
import { KycReuploadScreen } from '../screens/kyc/KycReuploadScreen';
import { KycReviewSubmitScreen } from '../screens/kyc/KycReviewSubmitScreen';
import { KycStatusScreen } from '../screens/kyc/KycStatusScreen';
import { PersonalInformationScreen } from '../screens/kyc/PersonalInformationScreen';
import { AadhaarVerificationScreen } from '../screens/kyc/AadhaarVerificationScreen';
import { DrivingLicenseVerificationScreen } from '../screens/kyc/DrivingLicenseVerificationScreen';
import { OptionalVehicleDocumentsScreen } from '../screens/kyc/OptionalVehicleDocumentsScreen';
import { VehicleInformationScreen } from '../screens/kyc/VehicleInformationScreen';
import { DocumentCaptureScreen } from '../screens/onboarding/DocumentCaptureScreen';
import { PermissionsScreen } from '../screens/onboarding/PermissionsScreen';
import { SelfieScreen } from '../screens/onboarding/SelfieScreen';
import { TrainingScreen } from '../screens/onboarding/TrainingScreen';
import { useAppStore } from '../store/useAppStore';
import { OnboardingStackParamList } from './types';

const Stack = createNativeStackNavigator<OnboardingStackParamList>();

export function OnboardingStack() {
  const kycStatus = useAppStore((s) => s.driver?.kycStatus);
  const trainingCompleted = useAppStore((s) => Boolean(s.driver?.trainingCompleted));
  const overallStatus = useAppStore((s) => s.kycProfile.overall_status);
  const permissionsDone = useAppStore((s) => Boolean(s.kycDrafts.onboardingPermissionsDone));

  const initialRoute: keyof OnboardingStackParamList =
    kycStatus === 'APPROVED' && !trainingCompleted && overallStatus !== 'AUTO_APPROVED'
      ? 'Training'
      : overallStatus === 'AUTO_APPROVED' ||
          overallStatus === 'APPROVED' ||
          kycStatus === 'APPROVED'
        ? 'KycApproved'
        : overallStatus === 'UNDER_REVIEW' ||
            overallStatus === 'SUBMITTED' ||
            overallStatus === 'REJECTED' ||
            kycStatus === 'PENDING_REVIEW' ||
            kycStatus === 'REJECTED'
          ? 'KycStatus'
          : !permissionsDone
            ? 'Permissions'
            : 'KycHub';

  return (
    <Stack.Navigator initialRouteName={initialRoute} screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Permissions" component={PermissionsScreen} />
      <Stack.Screen name="KycHub" component={KycHubScreen} />
      <Stack.Screen name="PersonalInformation" component={PersonalInformationScreen} />
      <Stack.Screen name="AadhaarVerification" component={AadhaarVerificationScreen} />
      <Stack.Screen name="DrivingLicenseVerification" component={DrivingLicenseVerificationScreen} />
      <Stack.Screen name="VehicleInformation" component={VehicleInformationScreen} />
      <Stack.Screen name="IdentityVerification" component={DigiLockerKycScreen} />
      <Stack.Screen name="AadhaarEntry" component={LegacyIdentityRedirect} />
      <Stack.Screen name="AadhaarResult" component={LegacyIdentityRedirect} />
      <Stack.Screen name="PanEntry" component={LegacyIdentityRedirect} />
      <Stack.Screen name="PanResult" component={LegacyIdentityRedirect} />
      <Stack.Screen name="DrivingLicenceEntry" component={LegacyIdentityRedirect} />
      <Stack.Screen name="DrivingLicenceResult" component={LegacyIdentityRedirect} />
      {/* The active onboarding vehicle step uses the redesigned Auto/Bike/Car flow. */}
      <Stack.Screen name="VehicleDetails" component={VehicleInformationScreen} />
      <Stack.Screen name="RcUpload" component={ManualRcUploadRoute} />
      <Stack.Screen name="RcTally" component={ManualRcTallyRoute} />
      <Stack.Screen name="VehiclePhotos" component={ManualVehiclePhotosRoute} />
      <Stack.Screen name="Selfie" component={SelfieScreen} />
      <Stack.Screen name="Training" component={TrainingScreen} />
      <Stack.Screen name="OptionalVehicleDocuments" component={OptionalVehicleDocumentsScreen} />
      <Stack.Screen name="KycReviewSubmit" component={KycReviewSubmitScreen} />
      <Stack.Screen name="KycStatus" component={KycStatusScreen} />
      <Stack.Screen name="KycReupload" component={KycReuploadScreen} />
      <Stack.Screen name="KycApproved" component={KycApprovedScreen} />
      <Stack.Screen name="DocumentCapture" component={DocumentCaptureScreen} />
    </Stack.Navigator>
  );
}
