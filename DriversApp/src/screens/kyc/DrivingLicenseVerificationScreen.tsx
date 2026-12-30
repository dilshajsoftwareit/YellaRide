import { useKycDocumentForm } from './useKycDocumentForm';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { DateInput } from '../../components/guided/DateInput';
import {
  KycReferenceInput,
  KycReferencePanel,
  KycReferencePhotoTile,
  KycReferenceScreen,
} from '../../components/kyc/KycReferenceUi';
import { OnboardingStackParamList } from '../../navigation/types';
import { maskDlNumber, isValidDlNumber, isValidLicenseDateRange } from '../../utils/validators';
type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'DrivingLicenseVerification'>;
export function DrivingLicenseVerificationScreen() {
  const nav = useNavigation<Nav>();
  const { draft, save, upload, standalone, busy } = useKycDocumentForm();
  const [number, setNumber] = useState(draft?.licenseNumber ?? '');
  const [issued, setIssued] = useState(draft?.licenseIssuedDate ?? '');
  const [expiry, setExpiry] = useState(draft?.licenseExpiryDate ?? '');
  const [attempted, setAttempted] = useState(false);
  const valid =
    isValidDlNumber(number) &&
    isValidLicenseDateRange(issued, expiry) &&
    Boolean(draft?.licenseFrontUri) &&
    Boolean(draft?.licenseBackUri);
  const next = () => {
    setAttempted(true);
    if (!valid) return;
    if (standalone)
      return upload(
        'DL',
        { front_uri: draft?.licenseFrontUri, back_uri: draft?.licenseBackUri },
        { masked_number: maskDlNumber(number), issued_date: issued, expiry_date: expiry },
      );
    save({
      licenseNumber: number.trim().toUpperCase(),
      licenseIssuedDate: issued,
      licenseExpiryDate: expiry,
    });
    nav.navigate('VehicleInformation');
  };
  return (
    <KycReferenceScreen
      title="Driving License"
      onContinue={next}
      standalone={standalone}
      continueLabel={standalone ? (busy ? 'Uploading...' : 'Submit document') : undefined}
      disabled={busy || (attempted && !valid)}
    >
      <View style={{ gap: 18 }}>
        <Text style={{ color: '#5F6873', fontSize: 16, lineHeight: 23 }}>
          Add your license details and upload clear photos of both sides.
        </Text>
        <KycReferencePanel title="License Details">
          <KycReferenceInput
            label="Driving license number"
            value={number}
            placeholder="AP0120230012345"
            autoCapitalize="characters"
            onChangeText={(value) => setNumber(value.toUpperCase().replace(/[^A-Z0-9 -]/g, ''))}
            error={
              attempted && !isValidDlNumber(number) ? 'Enter a valid license number' : undefined
            }
          />
          <View style={{ gap: 12 }}>
            <DateInput
              label="Issued date"
              value={issued}
              onChange={setIssued}
              error={
                attempted && !isValidLicenseDateRange(issued, expiry)
                  ? 'Issued date is invalid'
                  : undefined
              }
            />
            <DateInput
              label="Expiry date"
              value={expiry}
              onChange={setExpiry}
              error={
                attempted && !isValidLicenseDateRange(issued, expiry)
                  ? 'License must not be expired'
                  : undefined
              }
            />
          </View>
        </KycReferencePanel>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          <KycReferencePhotoTile
            label="Front"
            uri={draft?.licenseFrontUri}
            onChange={(uri) => save({ licenseFrontUri: uri })}
          />
          <KycReferencePhotoTile
            label="Back"
            uri={draft?.licenseBackUri}
            onChange={(uri) => save({ licenseBackUri: uri })}
          />
        </View>
        {attempted && !valid ? (
          <Text style={{ color: '#D63445', fontSize: 14 }}>
            Complete all license fields and upload both photos.
          </Text>
        ) : null}
      </View>
    </KycReferenceScreen>
  );
}
