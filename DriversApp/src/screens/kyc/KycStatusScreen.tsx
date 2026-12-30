import { isDemoMode } from '../../config/policy';
import { AppButton } from '../../components/AppButton';
import { isMockKycProvider, kycService } from '../../services/kyc';
import React from 'react';
import { Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { KycReferencePanel, KycReferenceScreen } from '../../components/kyc/KycReferenceUi';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'KycStatus'>;
export function KycStatusScreen() {
  const nav = useNavigation<Nav>();
  const profile = useAppStore((s) => s.kycProfile);
  const status = profile.overall_status;
  const approved = status === 'APPROVED';
  const rejected = status === 'REJECTED';
  const approve = useAppStore((s) => s.demoApproveKyc);
  const reject = useAppStore((s) => s.simulateKycDecision);
  const demoApproval =
    isDemoMode() && isMockKycProvider() && (status === 'UNDER_REVIEW' || status === 'SUBMITTED');
  const [checking, setChecking] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const refresh = async () => {
    setChecking(true);
    setMessage('');
    try {
      const id = useAppStore.getState().driver?.id;
      if (!id) throw Error();
      const response = await kycService.getKycStatus(id);
      const state = useAppStore.getState();
      if (state.driver?.id !== id || state.kycProfile !== profile) return;
      if (response.profile.driver_id !== id) throw Error();
      const decision = response.profile.overall_status;
      if (decision !== 'APPROVED' && decision !== 'REJECTED') {
        setMessage('No admin decision yet. Please check again later.');
        return;
      }
      useAppStore.setState({
        kycProfile: response.profile,
        kycDocuments: response.documents.length ? response.documents : state.kycDocuments,
        kycVehicle: response.vehicle ?? state.kycVehicle,
        driver: { ...state.driver, kycStatus: decision },
        kycDrafts: {
          ...state.kycDrafts,
          manualKyc: state.kycDrafts.manualKyc
            ? { ...state.kycDrafts.manualKyc, status: decision }
            : undefined,
        },
      });
    } catch {
      setMessage('Could not check your status. Please try again.');
    } finally {
      setChecking(false);
    }
  };
  const headline = approved
    ? 'KYC Approved'
    : rejected
      ? 'Correction Required'
      : 'Thank you for your time!';
  const body = approved
    ? 'Your KYC verification has been completed successfully.'
    : rejected
      ? (profile.rejection_summary ?? 'Please correct the highlighted information.')
      : 'We received your KYC documents. Please wait for admin approval before you start driving.';
  return (
    <KycReferenceScreen
      title="Application Status"
      disabled={checking}
      onContinue={() =>
        approved
          ? nav.navigate('KycApproved')
          : rejected
            ? nav.navigate('KycReupload')
            : void refresh()
      }
      continueLabel={
        approved
          ? 'Continue'
          : rejected
            ? 'Fix and Resubmit'
            : checking
              ? 'Checking...'
              : 'Check status'
      }
    >
      <View style={{ gap: 18 }}>
        <KycReferencePanel>
          <View style={{ alignItems: 'center', gap: 10 }}>
            <Text
              style={{
                color: approved ? '#083D91' : rejected ? '#D63445' : '#B7791F',
                fontSize: 26,
                fontWeight: '800',
                textAlign: 'center',
              }}
            >
              {headline}
            </Text>
            <Text style={{ color: '#5F6873', fontSize: 16, lineHeight: 24, textAlign: 'center' }}>
              {body}
            </Text>
            {!!message && <Text accessibilityLiveRegion="polite">{message}</Text>}
          </View>
        </KycReferencePanel>
        {demoApproval && (
          <AppButton
            label="Demo admin approval"
            variant="secondary"
            icon="CheckCircle2"
            disabled={checking}
            onPress={async () => {
              setChecking(true);
              setMessage('');
              try {
                await approve();
              } catch {
                setMessage('Demo approval failed. Please try again.');
              } finally {
                setChecking(false);
              }
            }}
          />
        )}
        {demoApproval && (
          <AppButton
            label="Demo admin rejection"
            variant="secondary"
            disabled={checking}
            onPress={() => reject('REJECTED', 'Please re-upload a clear identity document.')}
          />
        )}
        <KycReferencePanel title="Progress">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {[
              'Submitted',
              'Reviewing',
              approved ? 'Approved' : rejected ? 'Correction' : 'Pending',
            ].map((label, index) => (
              <View key={label} style={{ alignItems: 'center', flex: 1, gap: 8 }}>
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: index === 2 && !approved ? '#F1F3F5' : '#E8F0FD',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: '#083D91', fontWeight: '800' }}>{index + 1}</Text>
                </View>
                <Text style={{ color: '#5F6873', fontSize: 12, textAlign: 'center' }}>{label}</Text>
              </View>
            ))}
          </View>
          {profile.submitted_at ? (
            <Text style={{ color: '#69727D', fontSize: 13, marginTop: 12 }}>
              Submitted: {new Date(profile.submitted_at).toLocaleDateString('en-IN')}
            </Text>
          ) : null}
        </KycReferencePanel>
      </View>
    </KycReferenceScreen>
  );
}
