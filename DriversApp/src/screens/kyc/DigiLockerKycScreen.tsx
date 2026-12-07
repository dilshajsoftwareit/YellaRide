/* eslint-disable @typescript-eslint/no-require-imports */
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  Icon,
  IconBadge,
  ListRow,
  OTPInput,
  ScreenContainer,
  StatusChip,
  TextField,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { DigiLockerIdentityCards } from '../../components/kyc/DigiLockerIdentityCards';
import { InAppCameraModal } from '../../components/kyc/InAppCameraModal';
import { KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { FEATURE_FLAGS, isDemoMode } from '../../config/policy';
import { useCountdown } from '../../hooks/useCountdown';
import { useTheme } from '../../hooks/useTheme';
import { AccountStackParamList, OnboardingStackParamList } from '../../navigation/types';
import { isMockKycProvider } from '../../services/kyc';
import { DigiLockerBundleScenario } from '../../services/kyc/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { AadhaarExtractedData, DlExtractedData, PanExtractedData } from '../../types';
import { isDocCompletedForProgression } from '../../utils/kycStateMachine';
import {
  isValidAadhaar,
  isValidDlNumber,
  isValidDob,
  isValidPan,
} from '../../utils/validators';

type Nav = NativeStackNavigationProp<
  OnboardingStackParamList & AccountStackParamList,
  'IdentityVerification'
>;
type Route = RouteProp<OnboardingStackParamList & AccountStackParamList, 'IdentityVerification'>;

type AuthSheetStep = 'identifier' | 'otp' | 'consent';
type ScreenPhase = 'intro' | 'fetching' | 'result' | 'error';
type StageAMethod = 'digilocker' | 'manual';
type ManualFlowMode = 'otp' | 'upload';
type UploadSlotKey =
  | 'aadhaarFront'
  | 'aadhaarBack'
  | 'panFront'
  | 'dlFront'
  | 'dlBack';

const SCENARIO_OPTIONS: { key: DigiLockerBundleScenario; label: string }[] = [
  { key: 'valid', label: 'Valid (PAN+Aadhaar+DL)' },
  { key: 'auth_failed', label: 'Auth Failed' },
  { key: 'doc_not_found', label: 'Doc Not Found' },
  { key: 'expired_dl', label: 'Expired DL' },
  { key: 'name_dob_mismatch', label: 'Name/DOB Mismatch' },
];

export function DigiLockerKycScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const isReupload = route.params?.isReupload;
  const inAccountFlow = route.params?.inAccountFlow;

  const { colors, layout, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const isMock = isMockKycProvider();
  const driver = useAppStore((s) => s.driver);
  const kycDrafts = useAppStore((s) => s.kycDrafts);
  const aadhaarDoc = useAppStore((s) => s.kycDocuments.find((d) => d.type === 'AADHAAR'));
  const panDoc = useAppStore((s) => s.kycDocuments.find((d) => d.type === 'PAN'));
  const dlDoc = useAppStore((s) => s.kycDocuments.find((d) => d.type === 'DL'));
  const verifyIdentityBundleViaDigiLocker = useAppStore(
    (s) => s.verifyIdentityBundleViaDigiLocker,
  );
  const startAadhaarOtp = useAppStore((s) => s.startAadhaarOtp);
  const verifyAadhaarOtp = useAppStore((s) => s.verifyAadhaarOtp);
  const verifyPanManual = useAppStore((s) => s.verifyPanManual);
  const verifyDlManual = useAppStore((s) => s.verifyDlManual);
  const submitManualIdentityDocuments = useAppStore((s) => s.submitManualIdentityDocuments);
  const showToast = useAppStore((s) => s.showToast);

  const alreadyVerified =
    Boolean(aadhaarDoc && isDocCompletedForProgression(aadhaarDoc.status)) &&
    Boolean(panDoc && isDocCompletedForProgression(panDoc.status)) &&
    Boolean(dlDoc && isDocCompletedForProgression(dlDoc.status));

  const [reverifyRequested, setReverifyRequested] = useState(Boolean(isReupload));
  const [rawPhase, setPhase] = useState<ScreenPhase>(() =>
    alreadyVerified && !isReupload ? 'result' : 'intro',
  );
  const phase: ScreenPhase =
    alreadyVerified && !reverifyRequested && rawPhase === 'intro' ? 'result' : rawPhase;
  const [method, setMethod] = useState<StageAMethod>('digilocker');
  const [manualFlowMode, setManualFlowMode] = useState<ManualFlowMode>('upload');

  const [consentChecked, setConsentChecked] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetStep, setSheetStep] = useState<AuthSheetStep>('identifier');
  const [identifierInput, setIdentifierInput] = useState('9876543210');
  const [identifierError, setIdentifierError] = useState<string>();
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string>();
  const [scenario, setScenario] = useState<DigiLockerBundleScenario>('valid');
  const [fetchProgressIdx, setFetchProgressIdx] = useState(0);
  const [failureReason, setFailureReason] = useState<string>();
  const { secondsLeft, restart } = useCountdown(30, false);

  const [manualName, setManualName] = useState(driver?.name ?? '');
  const [manualDob, setManualDob] = useState('1993-05-14');
  const [manualAadhaar, setManualAadhaar] = useState('');
  const [manualPan, setManualPan] = useState(kycDrafts.panNumber ?? '');
  const [manualDl, setManualDl] = useState(kycDrafts.dlNumber ?? '');
  const [manualAddress, setManualAddress] = useState('');
  const [aadhaarFrontUri, setAadhaarFrontUri] = useState<string | undefined>(
    isReupload ? undefined : kycDrafts.manualAadhaarFrontUri,
  );
  const [aadhaarBackUri, setAadhaarBackUri] = useState<string | undefined>(
    isReupload ? undefined : kycDrafts.manualAadhaarBackUri,
  );
  const [panFrontUri, setPanFrontUri] = useState<string | undefined>(
    isReupload ? undefined : kycDrafts.manualPanFrontUri,
  );
  const [dlFrontUri, setDlFrontUri] = useState<string | undefined>(
    isReupload ? undefined : kycDrafts.manualDlFrontUri,
  );
  const [dlBackUri, setDlBackUri] = useState<string | undefined>(
    isReupload ? undefined : kycDrafts.manualDlBackUri,
  );
  const [activeCameraSlot, setActiveCameraSlot] = useState<UploadSlotKey | null>(null);
  const [galleryDenied, setGalleryDenied] = useState(false);
  const [manualConsent, setManualConsent] = useState(false);
  const [manualFormError, setManualFormError] = useState<string>();
  const [manualOtpSheetOpen, setManualOtpSheetOpen] = useState(false);
  const [manualOtp, setManualOtp] = useState('');
  const [manualOtpError, setManualOtpError] = useState<string>();
  const [manualMaskedMobile, setManualMaskedMobile] = useState('••••••3210');
  const [manualBusy, setManualBusy] = useState(false);
  const { secondsLeft: manualResendSec, restart: restartManualTimer } = useCountdown(30, false);

  const aadhaarData = aadhaarDoc?.extracted_data as AadhaarExtractedData | undefined;
  const panData = panDoc?.extracted_data as PanExtractedData | undefined;
  const dlData = dlDoc?.extracted_data as DlExtractedData | undefined;

  const demoAadhaarOtp =
    process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode()
      ? (require('../../mocks/driverData') as typeof import('../../mocks/driverData')).DEMO_AADHAAR_OTP
      : '';

  const openDigiLockerSheet = () => {
    if (!consentChecked && !alreadyVerified) {
      showToast(t('kyc.identity.consentToast'), 'warning');
      return;
    }
    setSheetStep('identifier');
    setIdentifierError(undefined);
    setOtp('');
    setOtpError(undefined);
    setSheetOpen(true);
  };

  const handleSendAuthOtp = () => {
    const digits = identifierInput.replace(/\D/g, '');
    if (digits.length !== 10 && digits.length !== 12) {
      setIdentifierError(t('kyc.identity.errIdentifier'));
      return;
    }
    if (digits.length === 12) {
      setIdentifierInput(`XXXX XXXX ${digits.slice(-4)}`);
    }
    setIdentifierError(undefined);
    setOtp('');
    setOtpError(undefined);
    setSheetStep('otp');
    restart(30);
  };

  const handleVerifyAuthOtp = (code = otp) => {
    if (code.length !== 6) {
      setOtpError(t('kyc.identity.errOtp6'));
      return;
    }
    if (isDemoMode() && demoAadhaarOtp && code !== demoAadhaarOtp) {
      setOtpError(`${t('kyc.identity.errOtp6')} (${demoAadhaarOtp})`);
      return;
    }
    setOtpError(undefined);
    setSheetStep('consent');
  };

  const runBundleFetch = async (approved: boolean) => {
    setSheetOpen(false);
    setPhase('fetching');
    setFetchProgressIdx(1);
    setFailureReason(undefined);

    const stepTimer1 = setTimeout(() => setFetchProgressIdx(2), 260);
    const stepTimer2 = setTimeout(() => setFetchProgressIdx(3), 520);

    try {
      const digitsOnly = identifierInput.replace(/\D/g, '');
      const { bundle } = await verifyIdentityBundleViaDigiLocker({
        maskedIdentifier: digitsOnly.slice(-4) || '7419',
        approved,
        scenario: approved ? scenario : 'auth_failed',
        isReupload,
      });

      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      setFetchProgressIdx(3);

      if (bundle.verified) {
        setPhase('result');
        showToast(t('kyc.identity.resultTitle'), 'success');
      } else {
        setFailureReason(bundle.failureReason ?? t('kyc.identity.unableTitle'));
        setPhase('error');
      }
    } catch {
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      setFailureReason(t('kyc.identity.unableTitle'));
      setPhase('error');
    }
  };

  const handleStartManualVerification = async () => {
    const cleanName = manualName.trim();
    const cleanDob = manualDob.trim();
    const cleanAadhaar = manualAadhaar.replace(/\D/g, '');
    const cleanPan = manualPan.trim().toUpperCase();
    const cleanDl = manualDl.trim().toUpperCase().replace(/[\s-]/g, '');

    if (cleanName.length < 2) {
      setManualFormError(t('kyc.identity.errManualName'));
      return;
    }
    if (!isValidDob(cleanDob)) {
      setManualFormError(t('kyc.identity.errManualDob'));
      return;
    }
    if (!isValidAadhaar(cleanAadhaar)) {
      setManualFormError(t('kyc.identity.errManualAadhaar'));
      return;
    }
    if (!isValidPan(cleanPan)) {
      setManualFormError(t('kyc.identity.errManualPan'));
      return;
    }
    if (!isValidDlNumber(cleanDl)) {
      setManualFormError(t('kyc.identity.errManualDl'));
      return;
    }
    if (!manualConsent) {
      setManualFormError(t('kyc.identity.errManualConsent'));
      return;
    }

    setManualFormError(undefined);
    setManualBusy(true);
    try {
      const init = await startAadhaarOtp({
        aadhaarNumber: cleanAadhaar,
        name: cleanName,
        consent: true,
      });
      setManualAadhaar(init.maskedAadhaar);
      setManualMaskedMobile(init.maskedMobile);
      setManualOtp('');
      setManualOtpError(undefined);
      setManualOtpSheetOpen(true);
      restartManualTimer(30);
    } catch {
      setManualFormError(t('kyc.identity.unableTitle'));
    } finally {
      setManualBusy(false);
    }
  };

  const handleVerifyManualOtpAndDocs = async (code = manualOtp) => {
    if (code.length !== 6) {
      setManualOtpError(t('kyc.identity.errOtp6'));
      return;
    }
    setManualOtpError(undefined);
    setManualBusy(true);
    try {
      const aadhaarRes = await verifyAadhaarOtp({
        otp: code,
        enteredName: manualName.trim(),
        isReupload,
      });
      if (!aadhaarRes.result.verified) {
        if ((aadhaarRes.result.attemptsRemaining ?? 1) <= 0 || aadhaarRes.result.lockedUntil) {
          setManualOtpSheetOpen(false);
          setFailureReason(aadhaarRes.result.failureReason ?? t('kyc.identity.unableTitle'));
          setPhase('error');
        } else if (aadhaarRes.result.nameMatch === false) {
          setManualOtpSheetOpen(false);
          setFailureReason(aadhaarRes.result.failureReason ?? t('kyc.identity.unableTitle'));
          setPhase('error');
        } else {
          setManualOtpError(aadhaarRes.result.failureReason ?? t('kyc.identity.errOtp6'));
        }
        return;
      }

      setManualOtpSheetOpen(false);
      setPhase('fetching');
      setFetchProgressIdx(2);

      const panRes = await verifyPanManual({
        panNumber: manualPan.trim().toUpperCase(),
        name: manualName.trim(),
        dob: manualDob.trim(),
        isReupload,
      });
      if (!panRes.result.valid) {
        setFailureReason(panRes.result.failureReason ?? t('kyc.identity.unableTitle'));
        setPhase('error');
        return;
      }

      setFetchProgressIdx(3);
      const dlRes = await verifyDlManual({
        dlNumber: manualDl.trim().toUpperCase().replace(/[\s-]/g, ''),
        dob: manualDob.trim(),
        name: manualName.trim(),
        isReupload,
      });
      if (!dlRes.result.valid) {
        setFailureReason(dlRes.result.failureReason ?? t('kyc.identity.unableTitle'));
        setPhase('error');
        return;
      }

      setPhase('result');
      showToast(t('kyc.identity.resultTitle'), 'success');
    } catch {
      setManualOtpSheetOpen(false);
      setFailureReason(t('kyc.identity.unableTitle'));
      setPhase('error');
    } finally {
      setManualBusy(false);
    }
  };

  const setUploadSlotUri = (slot: UploadSlotKey, uri: string | undefined) => {
    setManualFormError(undefined);
    switch (slot) {
      case 'aadhaarFront':
        setAadhaarFrontUri(uri);
        break;
      case 'aadhaarBack':
        setAadhaarBackUri(uri);
        break;
      case 'panFront':
        setPanFrontUri(uri);
        break;
      case 'dlFront':
        setDlFrontUri(uri);
        break;
      case 'dlBack':
        setDlBackUri(uri);
        break;
    }
  };

  const getUploadSlotUri = (slot: UploadSlotKey): string | undefined => {
    switch (slot) {
      case 'aadhaarFront':
        return aadhaarFrontUri;
      case 'aadhaarBack':
        return aadhaarBackUri;
      case 'panFront':
        return panFrontUri;
      case 'dlFront':
        return dlFrontUri;
      case 'dlBack':
        return dlBackUri;
    }
  };

  const pickUploadFromGallery = async (slot: UploadSlotKey) => {
    setGalleryDenied(false);
    setManualFormError(undefined);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setGalleryDenied(true);
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (!res.canceled && res.assets[0]?.uri) {
        setUploadSlotUri(slot, res.assets[0].uri);
      }
    } catch {
      setManualFormError(t('system.genericErrorBody'));
    }
  };

  const handleCameraSlotCaptured = (uri: string) => {
    const slot = activeCameraSlot;
    setActiveCameraSlot(null);
    if (slot) {
      setUploadSlotUri(slot, uri);
    }
  };

  const handleSubmitManualUpload = async () => {
    const cleanName = manualName.trim();
    const cleanDob = manualDob.trim();
    const cleanAadhaar = manualAadhaar.replace(/\D/g, '');
    const cleanPan = manualPan.trim().toUpperCase();
    const cleanDl = manualDl.trim().toUpperCase().replace(/[\s-]/g, '');

    if (cleanName.length < 2) {
      setManualFormError(t('kyc.identity.errManualName'));
      return;
    }
    if (!isValidDob(cleanDob)) {
      setManualFormError(t('kyc.identity.errManualDob'));
      return;
    }
    if (!isValidAadhaar(cleanAadhaar)) {
      setManualFormError(t('kyc.identity.errManualAadhaar'));
      return;
    }
    if (!isValidPan(cleanPan)) {
      setManualFormError(t('kyc.identity.errManualPan'));
      return;
    }
    if (!isValidDlNumber(cleanDl)) {
      setManualFormError(t('kyc.identity.errManualDl'));
      return;
    }
    if (!aadhaarFrontUri || !aadhaarBackUri || !panFrontUri || !dlFrontUri || !dlBackUri) {
      setManualFormError(t('kyc.identity.errUploadAllDocs'));
      return;
    }
    if (!manualConsent) {
      setManualFormError(t('kyc.identity.errManualConsent'));
      return;
    }

    setManualFormError(undefined);
    setManualBusy(true);
    try {
      const res = await submitManualIdentityDocuments({
        name: cleanName,
        dob: cleanDob,
        aadhaarNumber: cleanAadhaar,
        panNumber: cleanPan,
        dlNumber: cleanDl,
        addressSummary: manualAddress.trim() || undefined,
        aadhaarFrontUri,
        aadhaarBackUri,
        panFrontUri,
        dlFrontUri,
        dlBackUri,
        consent: true,
        isReupload,
      });
      if (!res.result.submitted) {
        setManualFormError(res.result.failureReason ?? t('kyc.identity.unableTitle'));
        return;
      }
      setManualAadhaar(res.result.maskedAadhaar);
      setPhase('result');
      showToast(t('kyc.identity.manualUploadSuccessToast'), 'success');
    } catch {
      setManualFormError(t('kyc.identity.unableTitle'));
    } finally {
      setManualBusy(false);
    }
  };

  const handleContinueNext = () => {
    if (inAccountFlow) {
      navigation.reset({ index: 0, routes: [{ name: 'Account' }] });
    } else if (isReupload) {
      navigation.navigate('KycReupload');
    } else {
      navigation.navigate('VehicleDetails');
    }
  };

  const isDigiResult = panData?.source === 'DIGILOCKER';
  const isManualUploadResult =
    aadhaarData?.source === 'MANUAL_UPLOAD' ||
    panData?.source === 'MANUAL_UPLOAD' ||
    dlData?.source === 'MANUAL_UPLOAD';
  const uploadSlotsReady = Boolean(
    aadhaarFrontUri && aadhaarBackUri && panFrontUri && dlFrontUri && dlBackUri,
  );
  const uploadSlotGroups: {
    groupTitle: string;
    groupIcon: 'UserCheck' | 'CreditCard' | 'Car';
    slots: { key: UploadSlotKey; label: string }[];
  }[] = [
    {
      groupTitle: t('kyc.identity.aadhaarTitle'),
      groupIcon: 'UserCheck',
      slots: [
        { key: 'aadhaarFront', label: t('kyc.identity.uploadAadhaarFront') },
        { key: 'aadhaarBack', label: t('kyc.identity.uploadAadhaarBack') },
      ],
    },
    {
      groupTitle: t('kyc.identity.panTitle'),
      groupIcon: 'CreditCard',
      slots: [{ key: 'panFront', label: t('kyc.identity.uploadPanFront') }],
    },
    {
      groupTitle: t('kyc.identity.dlTitle'),
      groupIcon: 'Car',
      slots: [
        { key: 'dlFront', label: t('kyc.identity.uploadDlFront') },
        { key: 'dlBack', label: t('kyc.identity.uploadDlBack') },
      ],
    },
  ];

  return (
    <ScreenContainer
      header={
        <KycStepperHeader
          title={t('kyc.identity.title')}
          subtitle={t('kyc.identity.subtitle')}
          currentStep="IDENTITY"
          onBack={() =>
            inAccountFlow ? navigation.navigate('MyDocuments') : navigation.navigate('KycHub')
          }
        />
      }
      footer={
        phase === 'intro' ? (
          method === 'digilocker' ? (
            <AppButton
              label={t('kyc.identity.continueDigiCta')}
              variant="primary"
              icon="ShieldCheck"
              disabled={!consentChecked}
              onPress={openDigiLockerSheet}
            />
          ) : manualFlowMode === 'upload' ? (
            <AppButton
              label={t('kyc.identity.submitManualUploadCta')}
              variant="primary"
              icon="Upload"
              loading={manualBusy}
              disabled={!manualConsent || !uploadSlotsReady}
              onPress={() => void handleSubmitManualUpload()}
            />
          ) : (
            <AppButton
              label={t('kyc.identity.sendAadhaarOtpCta')}
              variant="primary"
              icon="ArrowRight"
              loading={manualBusy}
              disabled={!manualConsent}
              onPress={() => void handleStartManualVerification()}
            />
          )
        ) : phase === 'result' ? (
          <View style={{ gap: spacing.xs }}>
            <AppButton
              label={
                inAccountFlow
                  ? t('kyc.identity.backToProfile')
                  : isReupload
                    ? t('kyc.identity.returnReupload')
                    : t('kyc.identity.continueVehicle')
              }
              variant="primary"
              icon="ArrowRight"
              onPress={handleContinueNext}
            />
            <AppButton
              label={t('kyc.identity.reverifyStageA')}
              variant="ghost"
              icon="RefreshCw"
              onPress={() => {
                setFailureReason(undefined);
                setManualAadhaar('');
                setAadhaarFrontUri(undefined);
                setAadhaarBackUri(undefined);
                setPanFrontUri(undefined);
                setDlFrontUri(undefined);
                setDlBackUri(undefined);
                setReverifyRequested(true);
                setPhase('intro');
              }}
            />
          </View>
        ) : phase === 'error' ? (
          <AppButton
            label={
              method === 'digilocker'
                ? t('kyc.identity.retryDigiCta')
                : t('kyc.identity.retryManualCta')
            }
            variant="primary"
            icon="RefreshCw"
            onPress={() => {
              setFailureReason(undefined);
              if (method === 'digilocker') {
                setConsentChecked(true);
                openDigiLockerSheet();
              } else {
                setManualAadhaar('');
                setPhase('intro');
              }
            }}
          />
        ) : null
      }
    >
      {phase === 'intro' ? (
        <View style={{ gap: spacing.md }}>
          {FEATURE_FLAGS.kycManualEntryFallback ? (
            <GlassSegmented
              value={method}
              onChange={(val) => {
                setMethod(val);
                setManualFormError(undefined);
              }}
              options={[
                { value: 'digilocker', label: t('kyc.identity.tabDigiLocker') },
                { value: 'manual', label: t('kyc.identity.tabManual') },
              ]}
            />
          ) : null}

          {method === 'digilocker' ? (
            <>
              <Card hero animateIn style={{ alignItems: 'center', gap: spacing.sm }}>
                <IconBadge icon="ShieldCheck" tone="primary" size={58} />
                <StatusChip label={t('kyc.identity.digiBadge')} tone="info" icon="Shield" />
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
                >
                  {t('kyc.identity.digiTitle')}
                </Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
                >
                  {t('kyc.identity.digiBody')}
                </Text>
              </Card>

              <Card style={{ gap: spacing.xs }}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.subtitle, { color: colors.textPrimary, marginBottom: 2 }]}
                >
                  {t('kyc.identity.docsFetchedTitle')}
                </Text>
                <ListRow
                  title={t('kyc.identity.panTitle')}
                  subtitle={t('kyc.identity.panSub')}
                  icon="CreditCard"
                  iconTone="primary"
                />
                <ListRow
                  title={t('kyc.identity.aadhaarTitle')}
                  subtitle={t('kyc.identity.aadhaarSub')}
                  icon="UserCheck"
                  iconTone="primary"
                />
                <ListRow
                  title={t('kyc.identity.dlTitle')}
                  subtitle={t('kyc.identity.dlSub')}
                  icon="Car"
                  iconTone="primary"
                  hideDivider
                />
              </Card>

              <Card tinted style={{ gap: spacing.sm }}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.caption, { color: colors.textSecondary }]}
                >
                  {t('kyc.identity.privacyNote')}
                </Text>

                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel={t('kyc.identity.digiConsentLabel')}
                  accessibilityState={{ checked: consentChecked }}
                  onPress={() => setConsentChecked((v) => !v)}
                  style={styles.consentRow}
                >
                  <View
                    style={[
                      styles.checkbox,
                      {
                        borderColor: consentChecked ? colors.primary : colors.borderStrong,
                        backgroundColor: consentChecked ? colors.primary : colors.glassTile,
                      },
                    ]}
                  >
                    {consentChecked ? <Icon name="Check" size={16} color={colors.onPrimary} /> : null}
                  </View>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                    style={[typography.bodyStrong, { color: colors.textPrimary, flex: 1 }]}
                  >
                    {t('kyc.identity.digiConsentLabel')}
                  </Text>
                </Pressable>
              </Card>
            </>
          ) : (
            <>
              <Card hero animateIn style={{ alignItems: 'center', gap: spacing.xs }}>
                <IconBadge icon="FileText" tone="primary" size={56} />
                <StatusChip label={t('kyc.identity.manualBadge')} tone="accent" icon="KeyRound" />
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
                >
                  {t('kyc.identity.manualTitle')}
                </Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
                >
                  {t('kyc.identity.manualBody')}
                </Text>
              </Card>

              <GlassSegmented
                value={manualFlowMode}
                onChange={(val) => {
                  setManualFlowMode(val);
                  setManualFormError(undefined);
                }}
                options={[
                  { value: 'upload', label: t('kyc.identity.manualModeUpload') },
                  { value: 'otp', label: t('kyc.identity.manualModeOtp') },
                ]}
              />

              <Card style={{ gap: spacing.sm }}>
                <TextField
                  label={t('kyc.identity.fullNameLabel')}
                  placeholder={t('kyc.identity.fullNamePlaceholder')}
                  value={manualName}
                  onChangeText={(txt) => {
                    setManualFormError(undefined);
                    setManualName(txt);
                  }}
                />
                <TextField
                  label={t('kyc.identity.dobLabel')}
                  placeholder="1993-05-14"
                  value={manualDob}
                  onChangeText={(txt) => {
                    setManualFormError(undefined);
                    setManualDob(txt);
                  }}
                />
                <TextField
                  label={t('kyc.identity.aadhaarLabel')}
                  placeholder="236712343243"
                  keyboardType="number-pad"
                  maxLength={14}
                  value={manualAadhaar}
                  onChangeText={(txt) => {
                    setManualFormError(undefined);
                    setManualAadhaar(txt);
                  }}
                />
                <TextField
                  label={t('kyc.identity.panLabel')}
                  placeholder="ABCDE1234F"
                  autoCapitalize="characters"
                  maxLength={10}
                  value={manualPan}
                  onChangeText={(txt) => {
                    setManualFormError(undefined);
                    setManualPan(txt.toUpperCase());
                  }}
                />
                <TextField
                  label={t('kyc.identity.dlLabel')}
                  placeholder="TS0920190041822"
                  autoCapitalize="characters"
                  maxLength={20}
                  value={manualDl}
                  onChangeText={(txt) => {
                    setManualFormError(undefined);
                    setManualDl(txt.toUpperCase());
                  }}
                />
                {manualFlowMode === 'upload' ? (
                  <TextField
                    label={t('kyc.identity.addressLabel')}
                    placeholder={t('kyc.identity.addressPlaceholder')}
                    value={manualAddress}
                    onChangeText={(txt) => {
                      setManualFormError(undefined);
                      setManualAddress(txt);
                    }}
                  />
                ) : null}

                {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isMock && isDemoMode() ? (
                  <AppButton
                    label="Fill Demo Stage A Sample"
                    variant="ghost"
                    icon="Sparkles"
                    onPress={() => {
                      setManualName(driver?.name ?? 'Demo Driver');
                      setManualDob('1993-05-14');
                      setManualAadhaar('236712343243');
                      setManualPan('ABCDE1234F');
                      setManualDl('TS0920190041822');
                      if (manualFlowMode === 'upload') {
                        setManualAddress('Madhapur, HITEC City, Hyderabad - 500081');
                        setAadhaarFrontUri('camera://demo-aadhaar-front.jpg');
                        setAadhaarBackUri('camera://demo-aadhaar-back.jpg');
                        setPanFrontUri('camera://demo-pan-front.jpg');
                        setDlFrontUri('camera://demo-dl-front.jpg');
                        setDlBackUri('camera://demo-dl-back.jpg');
                      }
                      setManualFormError(undefined);
                    }}
                  />
                ) : null}

                {manualFormError ? (
                  <Text
                    accessibilityRole="alert"
                    maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                    style={[typography.caption, { color: colors.danger, fontWeight: '600' }]}
                  >
                    {manualFormError}
                  </Text>
                ) : null}
              </Card>

              {manualFlowMode === 'upload' ? (
                <View style={{ gap: spacing.sm }}>
                  {galleryDenied ? (
                    <Card tinted style={{ gap: spacing.xs, borderWidth: 1, borderColor: colors.warning }}>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                        style={[typography.bodyStrong, { color: colors.warning }]}
                      >
                        {t('kyc.identity.galleryPermissionTitle')}
                      </Text>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                        style={[typography.caption, { color: colors.textSecondary }]}
                      >
                        {t('kyc.identity.galleryPermissionBody')}
                      </Text>
                      <AppButton
                        label={t('kyc.camera.openSettingsCta')}
                        variant="secondary"
                        icon="Settings"
                        onPress={() => void Linking.openSettings()}
                      />
                    </Card>
                  ) : null}

                  {uploadSlotGroups.map((group) => (
                    <Card key={group.groupTitle} style={{ gap: spacing.sm }}>
                      <View style={styles.uploadGroupHeader}>
                        <IconBadge icon={group.groupIcon} tone="primary" size={34} />
                        <Text
                          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                          style={[typography.bodyStrong, { color: colors.textPrimary, flex: 1 }]}
                        >
                          {group.groupTitle}
                        </Text>
                      </View>
                      {group.slots.map((slot) => {
                        const uri = getUploadSlotUri(slot.key);
                        const isFileUri = Boolean(uri && !uri.startsWith('camera://'));
                        return (
                          <View
                            key={slot.key}
                            style={[
                              styles.uploadSlotBox,
                              {
                                borderColor: uri ? colors.online : colors.borderStrong,
                                backgroundColor: colors.glassTile,
                                borderRadius: radii.md,
                              },
                            ]}
                          >
                            <View style={styles.uploadSlotTop}>
                              <Text
                                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                                style={[typography.bodyStrong, { color: colors.textPrimary, flex: 1 }]}
                              >
                                {slot.label}
                              </Text>
                              <StatusChip
                                label={uri ? t('kyc.rc.captured') : t('kyc.rc.required')}
                                tone={uri ? 'online' : 'warning'}
                                icon={uri ? 'CheckCircle2' : 'Upload'}
                              />
                            </View>
                            {isFileUri && uri ? (
                              <Image
                                source={{ uri }}
                                style={styles.uploadPreviewImage}
                                accessibilityLabel={slot.label}
                              />
                            ) : uri ? (
                              <Text
                                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                                style={[typography.caption, { color: colors.textSecondary }]}
                                numberOfLines={1}
                              >
                                {t('kyc.identity.uploadAttachedHint')}
                              </Text>
                            ) : null}
                            <View style={[styles.uploadActionRow, { gap: spacing.xs }]}>
                              <AppButton
                                label={uri ? t('kyc.rc.retakeCamera') : t('kyc.rc.camera')}
                                variant="secondary"
                                icon="Camera"
                                onPress={() => setActiveCameraSlot(slot.key)}
                                style={{ flex: 1 }}
                              />
                              <AppButton
                                label={t('kyc.rc.gallery')}
                                variant="secondary"
                                icon="Image"
                                onPress={() => void pickUploadFromGallery(slot.key)}
                                style={{ flex: 1 }}
                              />
                              {uri ? (
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={t('kyc.identity.removeUploadedDoc', {
                                    doc: slot.label,
                                  })}
                                  onPress={() => setUploadSlotUri(slot.key, undefined)}
                                  style={[
                                    styles.clearSlotBtn,
                                    {
                                      borderColor: `${colors.danger}44`,
                                      backgroundColor: `${colors.danger}12`,
                                      borderRadius: radii.md,
                                    },
                                  ]}
                                >
                                  <Icon name="Trash2" size={16} color={colors.danger} />
                                </Pressable>
                              ) : null}
                            </View>
                          </View>
                        );
                      })}
                    </Card>
                  ))}
                </View>
              ) : null}

              <Card tinted style={{ gap: spacing.xs }}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel={t('kyc.identity.manualConsentLabel')}
                  accessibilityState={{ checked: manualConsent }}
                  onPress={() => setManualConsent((v) => !v)}
                  style={styles.consentRow}
                >
                  <View
                    style={[
                      styles.checkbox,
                      {
                        borderColor: manualConsent ? colors.primary : colors.borderStrong,
                        backgroundColor: manualConsent ? colors.primary : colors.glassTile,
                      },
                    ]}
                  >
                    {manualConsent ? <Icon name="Check" size={16} color={colors.onPrimary} /> : null}
                  </View>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                    style={[typography.bodyStrong, { color: colors.textPrimary, flex: 1 }]}
                  >
                    {t('kyc.identity.manualConsentLabel')}
                  </Text>
                </Pressable>
                {isMock && process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.caption, { color: colors.textMuted }]}
                  >
                    Demo Aadhaar: 236712343243 • OTP: {demoAadhaarOtp}
                  </Text>
                ) : null}
              </Card>
            </>
          )}
        </View>
      ) : null}

      {phase === 'fetching' ? (
        <Card hero style={{ gap: spacing.md, paddingVertical: spacing.lg }}>
          <View style={{ alignItems: 'center', gap: spacing.xs }}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
            >
              {method === 'digilocker'
                ? t('kyc.identity.fetchingDigi')
                : t('kyc.identity.fetchingManual')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              {t('kyc.identity.fetchingSub')}
            </Text>
          </View>

          <View style={{ gap: spacing.xs }}>
            {[
              { label: t('kyc.identity.panTitle'), idx: 1 },
              { label: t('kyc.identity.aadhaarTitle'), idx: 2 },
              { label: t('kyc.identity.dlTitle'), idx: 3 },
            ].map((row) => {
              const done = fetchProgressIdx > row.idx;
              const active = fetchProgressIdx === row.idx;
              return (
                <Card key={row.label} tinted padding={12} style={styles.fetchRow}>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.bodyStrong, { color: colors.textPrimary, flex: 1 }]}
                  >
                    {row.label}
                  </Text>
                  {done ? (
                    <StatusChip label={t('kyc.common.verified')} tone="online" icon="CheckCircle2" />
                  ) : active ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <StatusChip label={t('kyc.identity.queued')} tone="offline" />
                  )}
                </Card>
              );
            })}
          </View>
        </Card>
      ) : null}

      {phase === 'result' ? (
        <View style={{ gap: spacing.md }}>
          <Card hero style={{ alignItems: 'center', gap: spacing.xs }}>
            <IconBadge
              icon={isManualUploadResult ? 'Clock' : 'BadgeCheck'}
              tone={isManualUploadResult ? 'warning' : 'online'}
              size={58}
            />
            <StatusChip
              label={
                isDigiResult
                  ? t('kyc.hub.verifiedDigilocker')
                  : isManualUploadResult
                    ? t('kyc.identity.submittedUploadChip')
                    : t('kyc.identity.verifiedManualChip')
              }
              tone={isManualUploadResult ? 'warning' : 'online'}
              icon={isManualUploadResult ? 'Upload' : 'ShieldCheck'}
            />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
            >
              {isManualUploadResult
                ? t('kyc.identity.resultUploadTitle')
                : t('kyc.identity.resultTitle')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              {isDigiResult
                ? t('kyc.identity.resultDigiBody')
                : isManualUploadResult
                  ? t('kyc.identity.resultUploadBody')
                  : t('kyc.identity.resultManualBody')}
            </Text>
          </Card>

          <DigiLockerIdentityCards
            aadhaar={aadhaarData}
            pan={panData}
            dl={dlData}
            nameAndDobMatched={!isManualUploadResult}
          />
        </View>
      ) : null}

      {phase === 'error' ? (
        <Card hero style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg }}>
          <IconBadge icon="XCircle" tone="danger" size={60} />
          <StatusChip label={t('kyc.identity.failedChip')} tone="danger" icon="AlertTriangle" />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            {t('kyc.identity.unableTitle')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {failureReason}
          </Text>
        </Card>
      ) : null}

      <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} dismissible>
        <View style={{ gap: spacing.md }}>
          <View style={{ alignItems: 'center', gap: spacing.xs }}>
            <IconBadge icon="ShieldCheck" tone="primary" size={50} />
            <StatusChip label={isMock && isDemoMode() ? 'DIGILOCKER SANDBOX' : 'DIGILOCKER'} tone="info" />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
            >
              {sheetStep === 'identifier'
                ? t('kyc.identity.sheetSignInTitle')
                : sheetStep === 'otp'
                  ? t('kyc.identity.sheetOtpTitle')
                  : t('kyc.identity.sheetConsentTitle')}
            </Text>
          </View>

          {sheetStep === 'identifier' ? (
            <View style={{ gap: spacing.sm }}>
              <TextField
                label={t('kyc.identity.mobileAadhaarLabel')}
                placeholder={t('kyc.identity.mobileAadhaarPlaceholder')}
                keyboardType="number-pad"
                maxLength={14}
                value={identifierInput}
                onChangeText={(txt) => {
                  setIdentifierError(undefined);
                  setIdentifierInput(txt);
                }}
                error={identifierError}
              />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textMuted }]}
              >
                {t('kyc.identity.mobileAadhaarPrivacy')}
              </Text>
              <AppButton
                label={t('kyc.identity.sendOtpCta')}
                variant="primary"
                icon="ArrowRight"
                onPress={handleSendAuthOtp}
              />
            </View>
          ) : null}

          {sheetStep === 'otp' ? (
            <View style={{ gap: spacing.sm }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
              >
                {t('kyc.identity.otpPrompt', { id: identifierInput })}
              </Text>
              <OTPInput
                value={otp}
                onChange={(code) => {
                  setOtpError(undefined);
                  setOtp(code);
                  if (code.length === 6) {
                    handleVerifyAuthOtp(code);
                  }
                }}
                error={otpError}
              />
              {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}
                >
                  Demo OTP: {demoAadhaarOtp}
                </Text>
              ) : null}
              <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                <AppButton
                  label={
                    secondsLeft > 0
                      ? t('wallet.pin.resendIn', { seconds: secondsLeft })
                      : t('wallet.pin.resendOtp')
                  }
                  variant="secondary"
                  disabled={secondsLeft > 0}
                  onPress={() => restart(30)}
                  style={{ flex: 1 }}
                />
                <AppButton
                  label={t('kyc.identity.verifyOtpCta')}
                  variant="primary"
                  onPress={() => handleVerifyAuthOtp(otp)}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          ) : null}

          {sheetStep === 'consent' ? (
            <View style={{ gap: spacing.sm }}>
              <Card tinted style={{ gap: spacing.xs }}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.bodyStrong, { color: colors.textPrimary }]}
                >
                  {t('kyc.identity.consentScopeTitle')}
                </Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.caption, { color: colors.textSecondary }]}
                >
                  {t('kyc.identity.consentScopeLines')}
                </Text>
              </Card>

              {isMock && isDemoMode() ? (
                <View style={{ gap: spacing.xs }}>
                  <View style={[styles.chipRow, { gap: spacing.xs }]}>
                    {SCENARIO_OPTIONS.map((item) => {
                      const selected = scenario === item.key;
                      return (
                        <Pressable
                          key={item.key}
                          accessibilityRole="radio"
                          accessibilityLabel={item.label}
                          accessibilityState={{ selected }}
                          onPress={() => setScenario(item.key)}
                          style={[
                            styles.scenarioChip,
                            {
                              minHeight: layout.hitTargetMin,
                              borderRadius: radii.pill,
                              borderColor: selected ? colors.primary : colors.glassBorder,
                              backgroundColor: selected ? colors.primarySoft : colors.glassTile,
                            },
                          ]}
                        >
                          <Text
                            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                            style={[
                              typography.caption,
                              {
                                color: selected ? colors.primary : colors.textPrimary,
                                fontWeight: '700',
                              },
                            ]}
                          >
                            {item.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <AppButton
                label={t('kyc.identity.approveFetchCta')}
                variant="primary"
                icon="ShieldCheck"
                onPress={() => void runBundleFetch(true)}
              />
              <AppButton
                label={t('kyc.identity.denyCancelCta')}
                variant="ghost"
                onPress={() => void runBundleFetch(false)}
              />
            </View>
          ) : null}
        </View>
      </BottomSheet>

      <BottomSheet
        visible={manualOtpSheetOpen}
        onClose={() => !manualBusy && setManualOtpSheetOpen(false)}
        dismissible={!manualBusy}
      >
        <View style={{ gap: spacing.md }}>
          <View style={{ alignItems: 'center', gap: spacing.xs }}>
            <IconBadge icon="KeyRound" tone="primary" size={50} />
            <StatusChip label="UIDAI OTP" tone="info" />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
            >
              {t('kyc.identity.aadhaarOtpTitle')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              {t('kyc.identity.aadhaarOtpBody', { mobile: manualMaskedMobile })}
            </Text>
          </View>

          <OTPInput
            value={manualOtp}
            onChange={(code) => {
              setManualOtpError(undefined);
              setManualOtp(code);
              if (code.length === 6) {
                void handleVerifyManualOtpAndDocs(code);
              }
            }}
            error={manualOtpError}
          />

          {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}
            >
              Demo OTP: {demoAadhaarOtp}
            </Text>
          ) : null}

          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            <AppButton
              label={
                manualResendSec > 0
                  ? t('wallet.pin.resendIn', { seconds: manualResendSec })
                  : t('wallet.pin.resendOtp')
              }
              variant="secondary"
              disabled={manualResendSec > 0 || manualBusy}
              onPress={() => restartManualTimer(30)}
              style={{ flex: 1 }}
            />
            <AppButton
              label={t('kyc.identity.verifyContinueCta')}
              variant="primary"
              loading={manualBusy}
              onPress={() => void handleVerifyManualOtpAndDocs(manualOtp)}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </BottomSheet>

      <InAppCameraModal
        visible={activeCameraSlot !== null}
        title={t('kyc.identity.captureDocTitle')}
        guideText={t('kyc.identity.captureDocGuide')}
        onClose={() => setActiveCameraSlot(null)}
        onCaptured={handleCameraSlotCaptured}
      />
    </ScreenContainer>
  );
}

export function LegacyIdentityRedirect() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  useEffect(() => {
    navigation.replace('IdentityVerification', route.params);
  }, [navigation, route.params]);
  return null;
}

const styles = StyleSheet.create({
  consentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fetchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  scenarioChip: {
    paddingHorizontal: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  uploadSlotBox: {
    padding: 12,
    borderWidth: 1,
    gap: 10,
  },
  uploadSlotTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  uploadActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  uploadPreviewImage: {
    width: '100%',
    height: 110,
    borderRadius: 8,
  },
  clearSlotBtn: {
    minWidth: 48,
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
