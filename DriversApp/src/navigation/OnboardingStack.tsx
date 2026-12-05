import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import { DigiLockerKycScreen, LegacyIdentityRedirect } from '../screens/kyc/DigiLockerKycScreen';
import { KycApprovedScreen } from '../screens/kyc/KycApprovedScreen';
import { KycHubScreen } from '../screens/kyc/KycHubScreen';
import { KycReuploadScreen } from '../screens/kyc/KycReuploadScreen';
import { KycReviewSubmitScreen } from '../screens/kyc/KycReviewSubmitScreen';
import { KycStatusScreen } from '../screens/kyc/KycStatusScreen';
import { RcTallyScreen } from '../screens/kyc/RcTallyScreen';
import { RcUploadScreen } from '../screens/kyc/RcUploadScreen';
import { VehicleDetailsScreen } from '../screens/kyc/VehicleDetailsScreen';
import { VehiclePhotosScreen } from '../screens/kyc/VehiclePhotosScreen';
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
    kycStatus === 'APPROVED' && !trainingCompleted
      ? 'Training'
      : overallStatus === 'AUTO_APPROVED' || overallStatus === 'APPROVED' || kycStatus === 'APPROVED'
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
      <Stack.Screen name="IdentityVerification" component={DigiLockerKycScreen} />
      <Stack.Screen name="AadhaarEntry" component={LegacyIdentityRedirect} />
      <Stack.Screen name="AadhaarOtp" component={LegacyIdentityRedirect} />
      <Stack.Screen name="AadhaarResult" component={LegacyIdentityRedirect} />
      <Stack.Screen name="PanEntry" component={LegacyIdentityRedirect} />
      <Stack.Screen name="PanResult" component={LegacyIdentityRedirect} />
      <Stack.Screen name="DrivingLicenceEntry" component={LegacyIdentityRedirect} />
      <Stack.Screen name="DrivingLicenceResult" component={LegacyIdentityRedirect} />
      <Stack.Screen name="VehicleDetails" component={VehicleDetailsScreen} />
      <Stack.Screen name="RcUpload" component={RcUploadScreen} />
      <Stack.Screen name="RcTally" component={RcTallyScreen} />
      <Stack.Screen name="VehiclePhotos" component={VehiclePhotosScreen} />
      <Stack.Screen name="Selfie" component={SelfieScreen} />
      <Stack.Screen name="Training" component={TrainingScreen} />
      <Stack.Screen name="KycReviewSubmit" component={KycReviewSubmitScreen} />
      <Stack.Screen name="KycStatus" component={KycStatusScreen} />
      <Stack.Screen name="KycReupload" component={KycReuploadScreen} />
      <Stack.Screen name="KycApproved" component={KycApprovedScreen} />
      <Stack.Screen name="DocumentCapture" component={DocumentCaptureScreen} />
    </Stack.Navigator>
  );
}
