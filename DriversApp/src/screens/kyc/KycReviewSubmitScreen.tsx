import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GENDER_LABEL_KEYS, isDriverGender } from '../../types/kyc';
import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Icon } from '../../components/Icon';
import { KycReferencePanel, KycReferenceScreen } from '../../components/kyc/KycReferenceUi';
import { useTheme } from '../../hooks/useTheme';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';

type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'KycReviewSubmit'>;

export function KycReviewSubmitScreen() {
  const { t } = useTranslation();
  const nav = useNavigation<Nav>();
  const { colors, typography } = useTheme();
  const draft = useAppStore((s) => s.kycDrafts.manualKyc);
  const selfie = useAppStore((s) => s.kycDrafts.manualSelfieUri);
  const save = useAppStore((s) => s.saveManualKycDraft);
  const submit = useAppStore((s) => s.submitManualKycApplication);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!draft) {
    return (
      <KycReferenceScreen title="Review Details" onContinue={() => nav.goBack()}>
        <Text style={{ color: colors.textSecondary, fontSize: 16 }}>
          Complete the KYC steps first.
        </Text>
      </KycReferenceScreen>
    );
  }

  const section = (title: string, lines: string[], route: keyof OnboardingStackParamList) => (
    <KycReferencePanel>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={[typography.title, { color: colors.textPrimary }]}>{title}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit ${title}`}
          onPress={() => nav.navigate(route as never)}
          hitSlop={8}
        >
          <Text style={[typography.bodyStrong, { color: colors.primary }]}>Edit</Text>
        </Pressable>
      </View>
      {lines.map((line) => (
        <Text key={line} style={[typography.body, { color: colors.textSecondary }]}>
          {line}
        </Text>
      ))}
    </KycReferencePanel>
  );

  const send = async () => {
    if (!draft.declarationAccepted) {
      setError('Accept the declaration before submitting.');
      return;
    }
    setLoading(true);
    try {
      await submit();
      nav.reset({ index: 0, routes: [{ name: 'KycStatus' }] });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit your application.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KycReferenceScreen
      title="Review Details"
      continueLabel={loading ? 'Submitting...' : 'Submit KYC'}
      disabled={loading || !draft.declarationAccepted}
      onContinue={() => void send()}
    >
      <View style={{ gap: 14 }}>
        {section(
          'Personal Information',
          [
            draft.fullName,
            selfie ? 'Selfie captured for admin review' : 'Selfie missing',
            `${draft.dateOfBirth} · ${isDriverGender(draft.gender) ? t(GENDER_LABEL_KEYS[draft.gender]) : t('onboarding.genderRequired')}`,
            draft.email,
            `+91 ${draft.mobileNumber}`,
          ],
          'PersonalInformation',
        )}
        {draft.identityType === 'PAN'
          ? section('PAN Card', [draft.panMaskedNumber ?? '', `PAN front: ${draft.panFrontUri ? 'Attached' : 'Missing'}`], 'AadhaarVerification')
          : section('Aadhaar', [draft.aadhaarMaskedNumber, `Aadhaar front: ${draft.aadhaarFrontUri ? 'Attached' : 'Missing'}`, `Aadhaar back: ${draft.aadhaarBackUri ? 'Attached' : 'Missing'}`], 'AadhaarVerification')}
        {section(
          'Driving License',
          [
            draft.licenseNumber,
            `Issued ${draft.licenseIssuedDate}`,
            `Expires ${draft.licenseExpiryDate}`,
          ],
          'DrivingLicenseVerification',
        )}
        {section(
          'Vehicle Verification',
          [
            `${draft.vehicleCategory} · ${draft.vehicleBrand} ${draft.vehicleModel}`,
            draft.vehicleColor,
            `Fuel type: ${draft.vehicleFuel || 'Not selected'}`,
            draft.registrationNumber,
            'Vehicle photos: front, back and side',
            `Fitness: ${draft.fitnessUri ? 'Attached' : 'Skipped'}`,
            `Insurance: ${draft.insuranceUri ? 'Attached' : 'Skipped'}`,
            `PUC: ${draft.pucUri ? 'Attached' : 'Skipped'}`,
            `Permit: ${draft.permitUri ? 'Attached' : 'Skipped'}`,
            'RC photos: front and back',
          ],
          'VehicleInformation',
        )}

        <KycReferencePanel>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel="Declaration: I confirm my information is accurate"
            accessibilityState={{ checked: draft.declarationAccepted }}
            onPress={() => {
              save({ declarationAccepted: !draft.declarationAccepted });
              setError('');
            }}
            style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}
          >
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: 6,
                borderWidth: 2,
                borderColor: draft.declarationAccepted ? colors.primary : colors.inputBorder,
                backgroundColor: draft.declarationAccepted ? colors.primary : colors.surface,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {draft.declarationAccepted ? (
                <Icon name="Check" size={17} color={colors.onPrimary} />
              ) : null}
            </View>
            <Text style={[typography.body, { color: colors.textPrimary, flex: 1 }]}>
              I confirm my information is accurate and consent to verification under the Privacy
              Policy.
            </Text>
          </Pressable>
          {error ? (
            <Text accessibilityRole="alert" style={[typography.caption, { color: colors.danger }]}>
              {error}
            </Text>
          ) : null}
        </KycReferencePanel>
      </View>
    </KycReferenceScreen>
  );
}
