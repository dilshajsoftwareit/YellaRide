import { useUiText } from '../../i18n/useUiText';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';
import { AppButton, Card, ScreenContainer, StatusChip } from '../../components';
import { StepHeader } from '../../components/guided/StepWizard';
import { ValidatedInput } from '../../components/guided/ValidatedInput';
import { DateInput, validDate } from '../../components/guided/DateInput';
import { UploadPreview } from '../../components/guided/DocumentPreviewModal';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { InAppCameraModal } from '../../components/kyc/InAppCameraModal';
import { useAppStore } from '../../store/useAppStore';
import { useTheme } from '../../hooks/useTheme';
import { isDemoMode } from '../../config/policy';
import { verifyRcWithVahan, RcVerification } from '../../services/kyc/verifyRcWithVahan';
import { AccountStackParamList, OnboardingStackParamList } from '../../navigation/types';
type Routes = AccountStackParamList & OnboardingStackParamList;
const fields = [
  ['reg_no', 'Registration number'],
  ['owner_name', 'Owner name'],
  ['make', 'Make'],
  ['model', 'Model'],
  ['variant', 'Variant'],
  ['year', 'Manufacture year'],
  ['colour', 'Colour'],
  ['chassis_partial', 'Chassis number (last 5)'],
  ['engine_partial', 'Engine number (last 5)'],
] as const;
const dates = [['registration_date', 'Registration date']] as const;
export function RcUploadScreen() {
  const ui = useUiText();
  const nav = useNavigation<NativeStackNavigationProp<Routes>>();
  const route = useRoute<RouteProp<Routes, 'RcUpload'>>();
  const { colors, typography } = useTheme();
  const drafts = useAppStore((s) => s.kycDrafts);
  const save = useAppStore((s) => s.saveKycDraft);
  const vehicle = useAppStore((s) => s.kycVehicle);
  const [details, setDetails] = useState<Record<string, string>>(
    drafts.rcManual ?? {
      reg_no: vehicle?.reg_no ?? '',
      make: vehicle?.make ?? '',
      model: vehicle?.model ?? '',
      year: vehicle ? String(vehicle.year) : '',
      fuel: vehicle?.fuel ?? 'Petrol',
      colour: vehicle?.colour ?? '',
    },
  );
  const [step, setStep] = useState(0);
  const [attempted, setAttempted] = useState(false);
  const [result, setResult] = useState<RcVerification>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [camera, setCamera] = useState<'rcFrontUri' | 'rcBackUri' | null>(null);
  const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;
  const change = (key: string, value: string) => {
    const next = { ...details, [key]: value };
    setDetails(next);
    save({ rcManual: next });
    setResult(undefined);
  };
  const validate = (key: string, v: string) => {
    if (key === 'reg_no')
      return /^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{4}$/.test(v) ? undefined : 'Use AP31EF4821 format';
    if (key === 'year')
      return /^\d{4}$/.test(v) && Number(v) >= 1980 && Number(v) <= new Date().getFullYear()
        ? undefined
        : 'Enter a valid manufacture year';
    if (key.endsWith('_partial'))
      return /^[A-Z0-9]{5}$/i.test(v) ? undefined : 'Enter the last 5 characters';
    return v.trim().length > 1 ? undefined : 'This field is required';
  };
  const verify = async () => {
    setBusy(true);
    setResult(await verifyRcWithVahan(details));
    setBusy(false);
  };
  const finish = (manual = false) => {
    const now = new Date().toISOString();
    useAppStore.setState((s) => ({
      kycDocuments: s.kycDocuments.map((d) =>
        d.type === 'RC'
          ? {
              ...d,
              status: manual ? 'NEEDS_REVIEW' : 'VERIFIED',
              masked_number: details.reg_no,
              uploaded_files: {
                front_uri: drafts.rcFrontUri,
                back_uri: drafts.rcBackUri,
                uploaded_at: now,
              },
              extracted_data: { manualDetails: details, comparison: result },
              verified_at: manual ? undefined : now,
              expiry_date: d.expiry_date,
            }
          : d,
      ),
      kycVehicle: s.kycVehicle
        ? {
            ...s.kycVehicle,
          }
        : null,
    }));
    if (route.params?.inAccountFlow) nav.navigate('MyDocuments');
    else nav.navigate('VehiclePhotos', route.params);
  };
  const pick = async (key: 'rcFrontUri' | 'rcBackUri') => {
    try {
      const r = await DocumentPicker.getDocumentAsync({
        type: ['image/png', 'image/jpeg', 'application/pdf'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (!r.canceled && r.assets[0]) {
        const asset = r.assets[0];
        if (asset.mimeType && !['image/png', 'image/jpeg', 'application/pdf'].includes(asset.mimeType)) {
          throw Error('Choose a PNG, JPEG, or PDF file.');
        }
        if (typeof asset.size === 'number' && asset.size > MAX_DOCUMENT_SIZE_BYTES) {
          throw Error('File must be 10 MB or smaller.');
        }
        save({ [key]: asset.uri });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open photos.');
    }
  };
  return (
    <ScreenContainer
      header={
        <StepHeader
          title={ui("Registration certificate")}
          step={step + 1}
          total={3}
          labels={['Details', 'Upload', 'Verify']}
          onBack={() => (step ? setStep(step - 1) : nav.goBack())}
        />
      }
      footer={
        <View style={{ gap: 8 }}>
          {step < 2 ? (
            <AppButton
              label={ui("Continue")}
              onPress={() => {
                setAttempted(true);
                if (step === 0) {
                  if (
                    fields.some(([k]) => validate(k, details[k] ?? '')) ||
                    dates.some(([k]) => !validDate(details[k] ?? ''))
                  )
                    return;
                  setStep(1);
                } else if (drafts.rcFrontUri && drafts.rcBackUri) setStep(2);
                else setError('Upload both sides of the RC.');
              }}
            />
          ) : (
            <>
              <AppButton
                label={result?.status === 'verified' ? ui("Continue") : 'Verify with VAHAN / Parivahan'}
                loading={busy}
                onPress={() => (result?.status === 'verified' ? finish() : void verify())}
              />
              {result?.status === 'unavailable' ? (
                <AppButton
                  label={ui("Submit for manual review")}
                  variant="secondary"
                  onPress={() => finish(true)}
                />
              ) : null}
              {result?.status === 'mismatch' ? (
                <AppButton
                  label={ui("Edit details & retry")}
                  variant="secondary"
                  onPress={() => {
                    setResult(undefined);
                    setStep(0);
                  }}
                />
              ) : null}
            </>
          )}
        </View>
      }
    >
      <View style={{ gap: 16 }}>
        {step === 0 ? (
          <Card>
            {isDemoMode() ? (
              <AppButton
                label={ui("Fill demo details")}
                icon="Sparkles"
                variant="secondary"
                size="compact"
                onPress={() => {
                  const demo = {
                    reg_no: 'AP31EF4821',
                    owner_name: 'Registered Owner',
                    make: 'Maruti Suzuki',
                    model: 'Dzire Tour S',
                    variant: 'Tour S',
                    year: '2022',
                    colour: 'White',
                    chassis_partial: 'E4821',
                    engine_partial: 'M4821',
                    fuel: 'Petrol',
                    registration_date: '2022-01-15',
                  };
                  setDetails(demo);
                  save({ rcManual: demo });
                  setResult(undefined);
                  setError('');
                }}
              />
            ) : null}
            {fields.map(([key, label]) => (
              <ValidatedInput
                key={key}
                label={label}
                leftIcon={
                  key === 'owner_name'
                    ? 'User'
                    : key === 'year'
                      ? 'Calendar'
                      : key === 'colour'
                        ? 'Droplets'
                        : key === 'reg_no'
                          ? 'CreditCard'
                          : 'Car'
                }
                value={details[key] ?? ''}
                onChangeText={(v) =>
                  change(
                    key,
                    ['reg_no', 'chassis_partial', 'engine_partial'].includes(key)
                      ? v.toUpperCase().replace(/\s/g, '')
                      : v,
                  )
                }
                validate={(v) => validate(key, v)}
                attempted={attempted}
              />
            ))}
            <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{ui("Fuel type")}</Text>
            <GlassSegmented
              value={details.fuel}
              onChange={(v) => change('fuel', v)}
              options={['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'].map((value) => ({
                label: value,
                value,
              }))}
            />
            {dates.map(([key, label]) => (
              <DateInput
                key={key}
                label={label}
                value={details[key] ?? ''}
                onChange={(v) => change(key, v)}
                error={
                  attempted && !validDate(details[key] ?? '') ? 'Choose a valid date' : undefined
                }
              />
            ))}
          </Card>
        ) : step === 1 ? (
          <Card>
            {(['rcFrontUri', 'rcBackUri'] as const).map((key, i) => (
              <UploadPreview
                key={key}
                title={`RC ${i ? 'back' : 'front'}`}
                uri={drafts[key]}
                onCamera={() => setCamera(key)}
                onGallery={() => void pick(key)}
                onDelete={() => save({ [key]: undefined })}
              />
            ))}
          </Card>
        ) : (
          <Card style={{ gap: 16 }}>
            <Text style={[typography.sectionTitle, { color: colors.textPrimary }]}>{ui("Compare registration records")}</Text>
            <Text style={[typography.body, { color: colors.textSecondary }]}>{ui("We compare your entry against the government record. Demo records are explicitly marked and are not official verification.")}</Text>
            {result ? (
              <>
                <StatusChip
                  label={`${result.source === 'demo' ? 'Demo · ' : ''}${result.status}`}
                  tone={
                    result.status === 'verified'
                      ? 'online'
                      : result.status === 'mismatch'
                        ? 'danger'
                        : 'warning'
                  }
                />
                <Text style={{ color: colors.textSecondary }}>{result.message}</Text>
                {result.rows.map((row) => (
                  <View
                    key={row.key}
                    style={{
                      gap: 4,
                      paddingBottom: 12,
                      borderBottomWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                      {row.match ? '✓' : '!'} {row.key.replace(/_/g, ' ')}
                    </Text>
                    <Text style={{ color: colors.textSecondary }}>Entered: {row.entered}</Text>
                    <Text style={{ color: row.match ? colors.online : colors.danger }}>
                      Record: {row.government}
                    </Text>
                  </View>
                ))}
              </>
            ) : null}
          </Card>
        )}
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      </View>
      <InAppCameraModal
        visible={camera !== null}
        title={ui("Capture RC")}
        guideText="All four corners visible; no glare."
        onClose={() => setCamera(null)}
        onCaptured={(uri) => {
          if (camera) save({ [camera]: uri });
          setCamera(null);
        }}
      />
    </ScreenContainer>
  );
}
