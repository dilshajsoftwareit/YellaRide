import React from 'react';
import { Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { KycReferencePanel, KycReferencePhotoTile, KycReferenceScreen } from '../../components/kyc/KycReferenceUi';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';

const documents = [
  ['Fitness Certificate', 'fitnessUri'],
  ['Insurance Certificate', 'insuranceUri'],
  ['PUC Certificate', 'pucUri'],
  ['Vehicle Permit', 'permitUri'],
] as const;

export function OptionalVehicleDocumentsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<OnboardingStackParamList>>();
  const draft = useAppStore((s) => s.kycDrafts.manualKyc);
  const save = useAppStore((s) => s.saveManualKycDraft);
  const hasDocuments = documents.some(([, key]) => Boolean(draft?.[key]));
  return (
    <KycReferenceScreen
      title="Optional Vehicle Documents"
      continueLabel={hasDocuments ? 'Continue' : 'Skip for now'}
      onContinue={() => navigation.navigate('KycReviewSubmit')}
    >
      <View style={{ gap: 18 }}>
        <Text style={{ color: '#5F6873', fontSize: 16, lineHeight: 23 }}>
          Upload any available documents or skip this step. Submitted documents will be reviewed by an admin.
        </Text>
        <KycReferencePanel title="Additional documents">
          {documents.map(([label, key]) => (
            <KycReferencePhotoTile key={key} label={label} required={false} uri={draft?.[key]} onChange={(uri) => save({ [key]: uri })} />
          ))}
        </KycReferencePanel>
      </View>
    </KycReferenceScreen>
  );
}
