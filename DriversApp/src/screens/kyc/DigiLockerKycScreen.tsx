import { useUiText } from '../../i18n/useUiText';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { AppButton, Card, ScreenContainer, Checkbox } from '../../components';
import { StepHeader } from '../../components/guided/StepWizard';
import { ValidatedInput } from '../../components/guided/ValidatedInput';
import { DateInput, validDate } from '../../components/guided/DateInput';
import { ReviewSummaryCard } from '../../components/guided/ReviewSummaryCard';
import { UploadPreview } from '../../components/guided/DocumentPreviewModal';
import { InAppCameraModal } from '../../components/kyc/InAppCameraModal';
import { isDemoMode } from '../../config/policy';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../store/useAppStore';
import { secureStorage } from '../../services/storage/secureStorage';
import { isMockKycProvider } from '../../services/kyc';
import { isValidAadhaar, isValidDob, isValidPan, isValidDlNumber } from '../../utils/validators';
import { OnboardingStackParamList, AccountStackParamList } from '../../navigation/types';

type Routes = OnboardingStackParamList & AccountStackParamList;
const names = ['Aadhaar', 'PAN', 'Driving licence', 'Review'];
const slots = [
  ['manualAadhaarFrontUri', 'manualAadhaarBackUri'],
  ['manualPanFrontUri'],
  ['manualDlFrontUri', 'manualDlBackUri'],
] as const;
type Slot = (typeof slots)[number][number];
export function DigiLockerKycScreen() {
  const ui = useUiText();
  const nav = useNavigation<NativeStackNavigationProp<Routes>>();
  const route = useRoute<RouteProp<Routes, 'IdentityVerification'>>();
  const { colors, typography } = useTheme();
  const drafts = useAppStore((s) => s.kycDrafts);
  const save = useAppStore((s) => s.saveKycDraft);
  const driver = useAppStore((s) => s.driver);
  const submit = useAppStore((s) => s.submitManualIdentityDocuments);
  const digi = useAppStore((s) => s.verifyIdentityBundleViaDigiLocker);
  const restored = route.params?.isReupload ? undefined : drafts.identityWizard;
  const [doc, setDoc] = useState(restored?.document ?? 0);
  const [phase, setPhase] = useState(restored?.phase ?? 0);
  const [confirmed, setConfirmed] = useState(restored?.confirmed ?? 0);
  const [values, setValues] = useState<Record<string, string>>(
    restored?.values ?? { name: driver?.name ?? '', panName: driver?.name ?? '' },
  );
  const [aadhaar, setAadhaar] = useState('');
  const [ready, setReady] = useState(false);
  const [camera, setCamera] = useState<Slot | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [consent, setConsent] = useState(false);
  const [replacedSlots, setReplacedSlots] = useState<Slot[]>([]);
  const targetIndex = ['AADHAAR', 'PAN', 'DL'].indexOf(route.params?.reuploadDocType ?? '');
  const requiredReplacementSlots = targetIndex >= 0 ? slots[targetIndex] : [];
  const replacementComplete = requiredReplacementSlots.every((slot) => replacedSlots.includes(slot));
  const replaceImage = (slot: Slot, uri: string) => {
    save({ [slot]: uri });
    setReplacedSlots((current) => current.includes(slot) ? current : [...current, slot]);
  };
  const secureKey = `identity-aadhaar-${driver?.id ?? 'draft'}`;
  useEffect(() => {
    let active = true;
    secureStorage
      .getItem(secureKey)
      .then((v) => {
        if (active) {
          setAadhaar(v ?? '');
          setReady(true);
        }
      })
      .catch(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [secureKey]);
  const persist = (
    nextDoc = doc,
    nextPhase = phase,
    nextConfirmed = confirmed,
    nextValues = values,
  ) =>
    save({
      identityWizard: {
        document: nextDoc,
        phase: nextPhase,
        confirmed: nextConfirmed,
        values: nextValues,
      },
    });
  const change = (key: string, value: string) => {
    const next = { ...values, [key]: value };
    setValues(next);
    const count = Math.min(confirmed, doc);
    setConfirmed(count);
    persist(doc, phase, count, next);
  };
  const back = () => {
    if (phase > 0) {
      setPhase(phase - 1);
      persist(doc, phase - 1);
    } else if (doc > 0) {
      setDoc(doc - 1);
      setPhase(0);
      persist(doc - 1, 0);
    } else nav.goBack();
  };
  const required = (v: string) =>
    v.trim().length >= 2 ? undefined : 'Enter at least 2 characters';
  const validation =
    doc === 0
      ? !required(values.name ?? '') && isValidDob(values.dob ?? '') && isValidAadhaar(aadhaar)
      : doc === 1
        ? isValidPan(values.pan ?? '') && !required(values.panName ?? '')
        : isValidDlNumber(values.dl ?? '') &&
          validDate(values.issue ?? '') &&
          validDate(values.expiry ?? '') &&
          (values.expiry ?? '') > (values.issue ?? '') &&
          (values.expiry ?? '') >= new Date().toISOString().slice(0, 10) &&
          !required(values.vehicleClass ?? '');
  const next = async () => {
    setAttempted(true);
    setError('');
    if (phase === 0) {
      if (!validation) return;
      if (doc === 0) {
        try {
          await secureStorage.setItem(secureKey, aadhaar);
        } catch {
          setError('Encrypted storage is unavailable. Please retry on your device.');
          return;
        }
      }
      setPhase(1);
      persist(doc, 1);
    } else if (phase === 1) {
      if (doc === targetIndex && !replacementComplete) {
        setError('Capture or select a new image for each side of the selected document.');
        return;
      }
      if (!slots[doc].every((k) => drafts[k])) {
        setError('Add every required side before continuing.');
        return;
      }
      setPhase(2);
      persist(doc, 2);
    } else {
      const count = Math.max(confirmed, doc + 1);
      setConfirmed(count);
      setDoc(doc + 1);
      setPhase(0);
      persist(doc + 1, 0, count);
    }
    setAttempted(false);
  };
  const upload = async (slot: Slot) => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('Allow photo access in device settings to choose a document.');
        return;
      }
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (!r.canceled && r.assets[0]) {
        replaceImage(slot, r.assets[0].uri);
      }
    } catch {
      setError('Could not open your photos. Please retry.');
    }
  };
  const finish = async () => {
    setBusy(true);
    setError('');
    try {
      if (!replacementComplete) throw Error('Replace all required images of the selected document.');
      if (!consent || confirmed < 3)
        throw Error('Confirm all documents and accept review consent.');
      const r = await submit({
        name: values.name,
        dob: values.dob,
        aadhaarNumber: aadhaar,
        panNumber: values.pan,
        dlNumber: values.dl,
        aadhaarFrontUri: drafts.manualAadhaarFrontUri!,
        aadhaarBackUri: drafts.manualAadhaarBackUri!,
        panFrontUri: drafts.manualPanFrontUri!,
        dlFrontUri: drafts.manualDlFrontUri!,
        dlBackUri: drafts.manualDlBackUri!,
        consent: true,
        isReupload: route.params?.isReupload,
      });
      if (!r.result.submitted) throw Error(r.result.failureReason ?? 'Submission failed.');
      useAppStore.setState((s) => ({
        kycDocuments: s.kycDocuments.map((d) =>
          d.type === 'DL'
            ? {
                ...d,
                expiry_date: values.expiry,
                extracted_data: {
                  ...d.extracted_data,
                  issue_date: values.issue,
                  expiry_date: values.expiry,
                  allowed_classes: values.vehicleClass
                    .split(',')
                    .map((c) => c.trim().toUpperCase()),
                },
              }
            : d,
        ),
      }));
      await secureStorage.deleteItem(secureKey);
      save({ identityWizard: undefined });
      if (route.params?.inAccountFlow) nav.navigate('MyDocuments');
      else nav.navigate('VehicleDetails');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please retry.');
    } finally {
      setBusy(false);
    }
  };
  const edit = (i: number) => {
    setDoc(i);
    setPhase(0);
    persist(i, 0);
  };
  return (
    <ScreenContainer
      header={
        <StepHeader
          title={`Identity · ${names[doc]}`}
          step={doc + 1}
          total={4}
          labels={['Aadhaar', 'PAN', 'DL', 'Review']}
          onBack={back}
        />
      }
      footer={
        <AppButton
          label={
            doc === 3 ? 'Submit for Admin Review' : phase === 2 ? 'Confirm document' : 'Continue'
          }
          loading={busy}
          disabled={!ready || (doc === 3 && (!consent || confirmed < 3))}
          onPress={() => void (doc === 3 ? finish() : next())}
        />
      }
    >
      <View style={{ gap: 16 }}>
        {route.params?.isReupload ? <Card tinted><Text style={[typography.body, { color: colors.textPrimary }]}>{ui("Identity re-upload: confirm Aadhaar, PAN and driving licence together. Replace the required document images, then submit the bundle for review.")}</Text></Card> : null}
        {doc < 3 ? (
          <FadeUp key={`${doc}-${phase}`} distance={14}>
          <Card style={{ gap: 8 }}>
            <Text style={[typography.sectionTitle, { color: colors.textPrimary }]}>
              {names[doc]} · {['Details', 'Upload', 'Preview & confirm'][phase]}
            </Text>
            <Text style={[typography.body, { color: colors.textSecondary }]}>{ui("Your progress saves automatically. Documents are checked by an administrator.")}</Text>
            {phase === 0 && isDemoMode() ? (
              <AppButton
                label={ui("Fill demo details")}
                icon="Sparkles"
                variant="secondary"
                size="compact"
                onPress={() => {
                  const nextValues = {
                    ...values,
                    ...(doc === 0
                      ? { name: driver?.name || 'Demo Driver', dob: '1995-06-15' }
                      : doc === 1
                        ? { pan: 'ABCDE1234F', panName: driver?.name || 'Demo Driver' }
                        : {
                            dl: 'AP3120220012345',
                            issue: '2022-01-15',
                            expiry: '2042-01-14',
                            vehicleClass: 'LMV, MCWG',
                          }),
                  };
                  setValues(nextValues);
                  persist(doc, phase, Math.min(confirmed, doc), nextValues);
                  setConfirmed(Math.min(confirmed, doc));
                  if (doc === 0) setAadhaar('236712343243');
                  setError('');
                }}
              />
            ) : null}
            {phase === 0 ? (
              <>
                {doc === 0 ? (
                  <>
                    <ValidatedInput
                      label={ui("Full legal name")}
                      value={values.name ?? ''}
                      onChangeText={(v) => change('name', v)}
                      validate={required}
                      attempted={attempted}
                    />
                    <DateInput
                      label={ui("Date of birth")}
                      value={values.dob ?? ''}
                      onChange={(v) => change('dob', v)}
                      error={
                        attempted && !isValidDob(values.dob ?? '')
                          ? 'Enter a valid adult date of birth'
                          : undefined
                      }
                    />
                    <ValidatedInput
                      label={ui("Aadhaar number")}
                      keyboardType="number-pad"
                      value={aadhaar}
                      maxLength={12}
                      leftIcon="CreditCard"
                      helperText="12 digits, without spaces"
                      onChangeText={(v) => {
                        setAadhaar(v.replace(/\D/g, '').slice(0, 12));
                        setConfirmed(0);
                      }}
                      validate={(v) =>
                        isValidAadhaar(v) ? undefined : 'Enter a valid 12-digit Aadhaar number'
                      }
                      attempted={attempted}
                    />
                  </>
                ) : doc === 1 ? (
                  <>
                    <ValidatedInput
                      label={ui("PAN number")}
                      value={values.pan ?? ''}
                      onChangeText={(v) =>
                        change(
                          'pan',
                          v
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, '')
                            .slice(0, 10),
                        )
                      }
                      validate={(v) => (isValidPan(v) ? undefined : 'Use ABCDE1234F format')}
                      attempted={attempted}
                      autoCapitalize="characters"
                    />
                    <ValidatedInput
                      label={ui("Name on PAN")}
                      value={values.panName ?? ''}
                      onChangeText={(v) => change('panName', v)}
                      validate={required}
                      attempted={attempted}
                    />
                  </>
                ) : (
                  <>
                    <ValidatedInput
                      label={ui("Driving licence number")}
                      value={values.dl ?? ''}
                      onChangeText={(v) => change('dl', v.toUpperCase())}
                      validate={(v) =>
                        isValidDlNumber(v) ? undefined : 'Enter state, RTO and licence number'
                      }
                      attempted={attempted}
                    />
                    <DateInput
                      label={ui("Issue date")}
                      value={values.issue ?? ''}
                      onChange={(v) => change('issue', v)}
                    />
                    <DateInput
                      label={ui("Expiry date")}
                      value={values.expiry ?? ''}
                      onChange={(v) => change('expiry', v)}
                      error={
                        attempted && !validation
                          ? 'Use a current expiry later than issue date'
                          : undefined
                      }
                    />
                    <ValidatedInput
                      label={ui("Vehicle class")}
                      helperText="For example LMV, MCWG or 3W"
                      value={values.vehicleClass ?? ''}
                      onChangeText={(v) => change('vehicleClass', v.toUpperCase())}
                      validate={required}
                      attempted={attempted}
                    />
                  </>
                )}
              </>
            ) : (
              slots[doc].map((slot, i) => (
                <UploadPreview
                  key={slot}
                  title={`${names[doc]} ${i === 0 ? 'front' : 'back'}`}
                  uri={drafts[slot]}
                  onCamera={() => setCamera(slot)}
                  onGallery={() => void upload(slot)}
                  onDelete={() => {
                    save({ [slot]: undefined });
                    setConfirmed(Math.min(confirmed, doc));
                    persist(doc, phase, Math.min(confirmed, doc));
                  }}
                />
              ))
            )}
          </Card>
          </FadeUp>
        ) : (
          <>
            {names.slice(0, 3).map((name, i) => (
              <ReviewSummaryCard
                key={name}
                title={`${name} ✓`}
                onEdit={() => edit(i)}
                rows={
                  i === 0
                    ? [
                        { label: 'Name', value: values.name },
                        { label: 'Date of birth', value: values.dob },
                        { label: 'Number', value: `XXXX XXXX ${aadhaar.slice(-4)}` },
                      ]
                    : i === 1
                      ? [
                          { label: 'Name', value: values.panName },
                          { label: 'PAN', value: values.pan },
                        ]
                      : [
                          { label: 'Licence', value: values.dl },
                          { label: 'Validity', value: `${values.issue} – ${values.expiry}` },
                          { label: 'Class', value: values.vehicleClass },
                        ]
                }
              />
            ))}
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Checkbox checked={consent} onToggle={() => setConsent(!consent)} />
              <Text style={[typography.body, { color: colors.textPrimary, flex: 1 }]}>{ui("I confirm these documents belong to me and consent to admin review.")}</Text>
            </View>
          </>
        )}
        {doc === 0 && phase === 0 ? (
          <AppButton
            label={ui("Use DigiLocker instead")}
            variant="secondary"
            loading={busy}
            onPress={async () => {
              setBusy(true);
              try {
                if (!isDemoMode() || !isMockKycProvider())
                  throw Error(
                    'Connect DigiLocker through your backend provider to continue. Use manual upload for now.',
                  );
                const r = await digi({ approved: true, scenario: 'valid' });
                if (!r.bundle.verified) throw Error(r.bundle.failureReason);
                nav.navigate(route.params?.inAccountFlow ? 'MyDocuments' : 'VehicleDetails');
              } catch (e) {
                setError(e instanceof Error ? e.message : 'DigiLocker unavailable');
              } finally {
                setBusy(false);
              }
            }}
          />
        ) : null}
        {error ? (
          <Text accessibilityRole="alert" style={{ color: colors.danger }}>
            {error}
          </Text>
        ) : null}
      </View>
      <InAppCameraModal
        visible={camera !== null}
        title={ui("Capture document")}
        guideText="All four corners visible; no glare."
        onClose={() => setCamera(null)}
        onCaptured={(uri) => {
          if (camera) replaceImage(camera, uri);
          setCamera(null);
        }}
      />
    </ScreenContainer>
  );
}
export function LegacyIdentityRedirect() {
  return <DigiLockerKycScreen />;
}