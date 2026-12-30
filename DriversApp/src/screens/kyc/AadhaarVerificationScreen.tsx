import { useKycDocumentForm } from './useKycDocumentForm';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  KycReferencePhotoTile,
  KycReferenceInput,
  KycReferencePanel,
  KycReferenceScreen,
} from '../../components/kyc/KycReferenceUi';
import { OnboardingStackParamList } from '../../navigation/types';
import { secureStorage } from '../../services/storage/secureStorage';
import { useAppStore } from '../../store/useAppStore';
import {
  maskPanNumber,
  isValidPan,
  formatAadhaarDisplay,
  isValidAadhaar,
  maskAadhaarNumber,
} from '../../utils/validators';
type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'AadhaarVerification'>;
export function AadhaarVerificationScreen() {
  const nav = useNavigation<Nav>();
  const { chooseIdentity, identityType, draft, save, upload, standalone, busy } =
    useKycDocumentForm();
  const [pan, setPan] = useState((identityType ?? draft?.identityType) === 'PAN');
  const [panNumber, setPanNumber] = useState('');
  const [number, setNumber] = useState('');
  const [attempted, setAttempted] = useState(false);
  const formatted = useMemo(() => formatAadhaarDisplay(number), [number]);
  useEffect(() => {
    if (standalone) return;
    void secureStorage
      .getItem(`manual-kyc-aadhaar-${useAppStore.getState().driver?.id ?? 'draft'}`)
      .then((value) => setNumber((value ?? '').replace(/\D/g, '').slice(0, 12)));
  }, [standalone]);
  const ready = pan ? !!draft?.panFrontUri : !!(draft?.aadhaarFrontUri && draft.aadhaarBackUri);
  const valid = (pan ? isValidPan(panNumber) : isValidAadhaar(number)) && ready;
  const next = async () => {
    setAttempted(true);
    if (!valid) return;
    if (pan) {
      const masked = maskPanNumber(panNumber);
      if (standalone)
        return upload('PAN', { front_uri: draft?.panFrontUri }, { masked_number: masked });
      save({ identityType: 'PAN', panMaskedNumber: masked, aadhaarMaskedNumber: '' });
      return nav.navigate('DrivingLicenseVerification');
    }
    if (standalone)
      return upload(
        'AADHAAR',
        { front_uri: draft?.aadhaarFrontUri, back_uri: draft?.aadhaarBackUri },
        { masked_number: maskAadhaarNumber(number) },
      );
    await secureStorage.setItem(
      `manual-kyc-aadhaar-${useAppStore.getState().driver?.id ?? 'draft'}`,
      number,
    );
    save({
      identityType: 'AADHAAR',
      panMaskedNumber: undefined,
      aadhaarMaskedNumber: maskAadhaarNumber(number),
    });
    nav.navigate('DrivingLicenseVerification');
  };
  return (
    <KycReferenceScreen
      title={
        standalone && !chooseIdentity
          ? pan
            ? 'PAN Verification'
            : 'Aadhaar Verification'
          : 'Aadhaar or PAN'
      }
      onContinue={() => void next()}
      standalone={standalone}
      continueLabel={standalone ? (busy ? 'Uploading...' : 'Submit document') : undefined}
      disabled={busy || (attempted && !valid)}
    >
      <View style={{ gap: 18 }}>
        {(!standalone || chooseIdentity) && (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {['Aadhaar', 'PAN'].map((label, i) => (
              <Pressable
                key={label}
                accessibilityLabel={label}
                accessibilityRole="radio"
                accessibilityState={{ checked: pan === !!i }}
                onPress={() => {
                  setPan(!!i);
                  setAttempted(false);
                }}
                style={{
                  flex: 1,
                  padding: 15,
                  borderRadius: 12,
                  backgroundColor: pan === !!i ? '#083D91' : '#E8F0FD',
                }}
              >
                <Text
                  style={{
                    textAlign: 'center',
                    fontWeight: '700',
                    color: pan === !!i ? 'white' : '#083D91',
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        {pan ? (
          <>
            <KycReferencePanel title="PAN Details">
              <KycReferenceInput
                label="PAN number"
                placeholder="ABCDE1234F"
                autoCapitalize="characters"
                maxLength={10}
                value={panNumber}
                onChangeText={(v) => setPanNumber(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                error={
                  attempted && !isValidPan(panNumber) ? 'Use the format ABCDE1234F' : undefined
                }
              />
            </KycReferencePanel>
          </>
        ) : (
          <>
            <Text style={{ color: '#5F6873', fontSize: 16, lineHeight: 23 }}>
              Enter your 12-digit Aadhaar number.
            </Text>
            <KycReferencePanel title="Aadhaar Details">
              <KycReferenceInput
                label="Aadhaar number"
                value={formatted}
                placeholder="XXXX XXXX XXXX"
                keyboardType="number-pad"
                maxLength={14}
                onChangeText={(value) => setNumber(value.replace(/\D/g, '').slice(0, 12))}
                error={attempted && !isValidAadhaar(number) ? 'Enter 12 digits' : undefined}
              />
            </KycReferencePanel>
          </>
        )}
        {(
          <>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {pan ? (
                <KycReferencePhotoTile
                  label="PAN front" imageOnly
                  uri={draft?.panFrontUri}
                  onChange={(uri) => save({ panFrontUri: uri })}
                />
              ) : (
                <>
                  <KycReferencePhotoTile
                    label="Aadhaar front" imageOnly
                    uri={draft?.aadhaarFrontUri}
                    onChange={(uri) => save({ aadhaarFrontUri: uri })}
                  />
                  <KycReferencePhotoTile
                    label="Aadhaar back" imageOnly
                    uri={draft?.aadhaarBackUri}
                    onChange={(uri) => save({ aadhaarBackUri: uri })}
                  />
                </>
              )}
            </View>
            {attempted && !ready && (
              <Text accessibilityRole="alert" style={{ color: '#B42318' }}>
                {pan ? 'Add the front of your PAN card.' : 'Add both sides of your Aadhaar card.'}
              </Text>
            )}
          </>
        )}
      </View>
    </KycReferenceScreen>
  );
}
