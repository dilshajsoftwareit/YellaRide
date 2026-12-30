import { useState } from 'react';
import { Alert } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { ManualKycDraft } from '../../types/kyc';

export function useKycDocumentForm() {
  const route =
    useRoute<
      RouteProp<
        OnboardingStackParamList,
        'AadhaarVerification' | 'DrivingLicenseVerification' | 'VehicleInformation'
      >
    >();
  const navigation = useNavigation();
  const standalone = !!route.params?.isReupload;
  const existing = useAppStore((s) => s.kycDrafts.manualKyc);
  const persist = useAppStore((s) => s.saveManualKycDraft);
  const submit = useAppStore((s) => s.markDocumentResubmitted);
  const [replacement, setReplacement] = useState<Partial<ManualKycDraft>>({});
  const [busy, setBusy] = useState(false);
  const save = (patch: Partial<ManualKycDraft>) => {
    if (standalone) setReplacement((previous) => ({ ...previous, ...patch }));
    else persist(patch);
  };
  const upload = async (...args: Parameters<typeof submit>) => {
    if (busy) return;
    setBusy(true);
    try {
      await submit(...args);
      if (navigation.isFocused()) navigation.goBack();
    } catch {
      Alert.alert('Upload failed', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return {
    vehicleDocument:
      route.params && 'vehicleDocument' in route.params ? route.params.vehicleDocument : undefined,
    chooseIdentity: !!(
      route.params &&
      'chooseIdentity' in route.params &&
      route.params.chooseIdentity
    ),
    photosOnly: !!(route.params && 'photosOnly' in route.params && route.params.photosOnly),
    identityType:
      route.params && 'identityType' in route.params ? route.params.identityType : undefined,
    draft: standalone ? replacement : existing,
    save,
    upload,
    standalone,
    busy,
  };
}
