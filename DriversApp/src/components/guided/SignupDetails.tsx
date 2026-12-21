import { useUiText } from '../../i18n/useUiText';
import React, { useState } from 'react';
import { Text } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { AppButton, Card } from '..';
import { SelectField } from './SelectField';
import { isDemoMode } from '../../config/policy';
import { ValidatedInput } from './ValidatedInput';
import { UploadPreview } from './DocumentPreviewModal';
import { InAppCameraModal } from '../kyc/InAppCameraModal';
import { useTheme } from '../../hooks/useTheme';
export function SignupDetails({
  step,
  values,
  onChange,
}: {
  step: number;
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) {
  const ui = useUiText();
  const { colors } = useTheme();
  const [camera, setCamera] = useState(false);
  const [error, setError] = useState('');
  const bankNames: Record<string, string> = {
    HDFC: 'HDFC Bank',
    SBIN: 'State Bank of India',
    ICIC: 'ICICI Bank',
    UTIB: 'Axis Bank',
    PUNB: 'Punjab National Bank',
  };
  const bankName = bankNames[(values.ifsc ?? '').slice(0, 4)];
  const fields =
    step === 1
      ? [
          ['street', 'House / street'],
          ['area', 'Area'],
          ['city', 'City'],
          ['state', 'State'],
          ['pin', 'PIN code'],
        ]
      : [
          ['holder', 'Account holder name'],
          ['account', 'Account number'],
          ['confirm', 'Confirm account number'],
          ['ifsc', 'IFSC'],
          ['upi', 'UPI ID (optional)'],
        ];
  const validate = (key: string, v: string) =>
    key === 'pin'
      ? /^[1-9]\d{5}$/.test(v)
        ? undefined
        : 'Enter a 6-digit PIN'
      : key === 'ifsc'
        ? /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v)
          ? undefined
          : 'Use ABCD0123456 format'
        : key === 'account'
          ? /^\d{9,18}$/.test(v)
            ? undefined
            : 'Use 9–18 digits'
          : key === 'confirm'
            ? v === values.account
              ? undefined
              : 'Account numbers must match'
            : key === 'upi'
              ? !v || /^[\w.\-]+@[\w]+$/.test(v)
                ? undefined
                : 'Use name@bank format'
              : v.trim()
                ? undefined
                : 'Required';
  return (
    <Card style={{ gap: 8 }}>
      {isDemoMode() ? (
        <AppButton
          label={ui("Fill demo details")}
          icon="Sparkles"
          variant="secondary"
          size="compact"
          onPress={() => {
            const demo =
              step === 1
                ? {
                    street: '12, Beach Road',
                    area: 'MVP Colony',
                    city: 'Visakhapatnam',
                    state: 'Andhra Pradesh',
                    pin: '530017',
                  }
                : {
                    holder: 'Demo Driver',
                    account: '123456789012',
                    confirm: '123456789012',
                    ifsc: 'SBIN0001234',
                    upi: 'demo@sbi',
                  };
            Object.entries(demo).forEach(([key, value]) => onChange(key, value!));
          }}
        />
      ) : null}
      {fields.map(([key, label]) =>
        key === 'state' ? (
          <SelectField
            key={key}
            label={ui("State / Union territory")}
            value={values.state ?? ''}
            onChange={(v) => onChange('state', v)}
            options={[
              'Andhra Pradesh',
              'Arunachal Pradesh',
              'Assam',
              'Bihar',
              'Chhattisgarh',
              'Goa',
              'Gujarat',
              'Haryana',
              'Himachal Pradesh',
              'Jharkhand',
              'Karnataka',
              'Kerala',
              'Madhya Pradesh',
              'Maharashtra',
              'Manipur',
              'Meghalaya',
              'Mizoram',
              'Nagaland',
              'Odisha',
              'Punjab',
              'Rajasthan',
              'Sikkim',
              'Tamil Nadu',
              'Telangana',
              'Tripura',
              'Uttar Pradesh',
              'Uttarakhand',
              'West Bengal',
              'Andaman and Nicobar Islands',
              'Chandigarh',
              'Dadra and Nagar Haveli and Daman and Diu',
              'Delhi',
              'Jammu and Kashmir',
              'Ladakh',
              'Lakshadweep',
              'Puducherry',
            ]}
          />
        ) : (
          <ValidatedInput
            key={key}
            label={label}
            leftIcon={
              key === 'street'
                ? 'Home'
                : key === 'area' || key === 'city'
                  ? 'MapPin'
                  : key === 'pin'
                    ? 'Navigation'
                    : key === 'holder'
                      ? 'User'
                      : key === 'ifsc'
                        ? 'Landmark'
                        : 'CreditCard'
            }
            maxLength={key === 'pin' ? 6 : key === 'account' || key === 'confirm' ? 18 : undefined}
            value={values[key] ?? ''}
            secureTextEntry={key === 'account'}
            keyboardType={['pin', 'account', 'confirm'].includes(key) ? 'number-pad' : 'default'}
            autoCapitalize={key === 'ifsc' ? 'characters' : 'none'}
            onChangeText={(v) =>
              onChange(
                key,
                key === 'ifsc'
                  ? v.toUpperCase().replace(/\s/g, '')
                  : ['pin', 'account', 'confirm'].includes(key)
                    ? v.replace(/\D/g, '')
                    : v,
              )
            }
            validate={(v) => validate(key, v)}
          />
        ),
      )}
      {step === 2 ? (
        <>
          {bankName ? (
            <Text style={{ color: colors.accentText }}>
              Bank: {bankName} (IFSC prefix; verify before payouts)
            </Text>
          ) : null}
          <Text style={{ color: colors.textSecondary }}>{ui("Your bank account is saved for setup. Verification happens in Bank details before payouts.")}</Text>
          <UploadPreview
            title={ui("Cancelled cheque / passbook (optional)")}
            uri={values.cheque}
            onCamera={() => setCamera(true)}
            onDelete={() => onChange('cheque', '')}
            onGallery={async () => {
              try {
                const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
                if (!p.granted) throw Error('Allow photo access in Settings.');
                const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
                if (!r.canceled) onChange('cheque', r.assets[0].uri);
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Could not open photos.');
              }
            }}
          />
          <InAppCameraModal
            visible={camera}
            title={ui("Bank document")}
            guideText="Keep all four corners visible."
            onClose={() => setCamera(false)}
            onCaptured={(uri) => {
              onChange('cheque', uri);
              setCamera(false);
            }}
          />
        </>
      ) : null}
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
    </Card>
  );
}
