import { manualSteps } from '../../utils/manualKyc';
import React from 'react';
import { Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { KycReferencePanel, KycReferenceScreen } from '../../components/kyc/KycReferenceUi';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'KycHub'>;
const steps = ['Personal Information', 'Aadhaar or PAN', 'Driving License', 'Vehicle Verification'];
export function KycHubScreen() {
  const nav = useNavigation<Nav>();
  const draft = useAppStore((s) => s.kycDrafts.manualKyc);
  const status = useAppStore((s) => s.kycProfile.overall_status);
  const complete = manualSteps(
    draft,
    useAppStore((s) => Boolean(s.driver?.avatarUri && s.kycDrafts.selfieLivenessVerified)),
  );
  const count = complete.filter(Boolean).length;
  const next = complete.findIndex((value) => !value);
  const routes = [
    'PersonalInformation',
    'AadhaarVerification',
    'DrivingLicenseVerification',
    'VehicleInformation',
  ] as const;
  const go = () => {
    if (status === 'SUBMITTED' || status === 'UNDER_REVIEW') return nav.navigate('KycStatus');
    if (count === 4) nav.navigate('KycReviewSubmit');
    else {
      const route = routes[next];
      if (route === 'PersonalInformation') nav.navigate(route);
      else if (route === 'AadhaarVerification') nav.navigate(route);
      else if (route === 'DrivingLicenseVerification') nav.navigate(route);
      else nav.navigate('VehicleInformation');
    }
  };
  return (
    <KycReferenceScreen
      title="KYC Verification"
      onContinue={go}
      continueLabel={
        status === 'SUBMITTED' || status === 'UNDER_REVIEW'
          ? 'View application status'
          : count === 4
            ? 'Review & Submit'
            : `Continue to ${steps[next]}`
      }
    >
      <View style={{ gap: 18 }}>
        <Text style={{ color: '#5F6873', fontSize: 16, lineHeight: 23 }}>
          Complete your profile in four simple steps to start driving with YellaRide.
        </Text>
        <KycReferencePanel>
          <Text style={{ color: '#111827', fontSize: 24, fontWeight: '800' }}>
            {count}/4 steps complete
          </Text>
          <View
            style={{ height: 10, borderRadius: 5, backgroundColor: '#E5E7EB', overflow: 'hidden' }}
          >
            <View style={{ width: `${count * 25}%`, height: '100%', backgroundColor: '#083D91' }} />
          </View>
        </KycReferencePanel>
        {steps.map((step, index) => (
          <KycReferencePanel key={step}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: complete[index] ? '#E8F0FD' : '#F1F3F5',
                }}
              >
                <Text
                  style={{
                    color: complete[index] ? '#083D91' : '#68717C',
                    fontSize: 18,
                    fontWeight: '800',
                  }}
                >
                  {complete[index] ? '✓' : index + 1}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#111827', fontSize: 17, fontWeight: '800' }}>{step}</Text>
                <Text style={{ color: '#69727D', fontSize: 14 }}>
                  {complete[index] ? 'Completed' : index === next ? 'Next step' : 'Pending'}
                </Text>
              </View>
            </View>
          </KycReferencePanel>
        ))}
        {status === 'UNDER_REVIEW' || status === 'SUBMITTED' ? (
          <Text
            onPress={() => nav.navigate('KycStatus')}
            style={{ color: '#083D91', fontSize: 16, fontWeight: '700', textAlign: 'center' }}
          >
            View application status
          </Text>
        ) : null}
      </View>
    </KycReferenceScreen>
  );
}
