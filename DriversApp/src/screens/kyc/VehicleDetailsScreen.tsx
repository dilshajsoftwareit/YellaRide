import { useUiText } from '../../i18n/useUiText';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  Icon,
  ScreenContainer,
  StatusChip,
  TextField,
  VehicleIcon,
  VehicleIconKind,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { isDemoMode } from '../../config/policy';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { AccountStackParamList, OnboardingStackParamList } from '../../navigation/types';
import { isMockKycProvider } from '../../services/kyc';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { DlExtractedData, KycFuelType, VehicleOwnership, VehicleType } from '../../types';
import { checkDlAllowsVehicleType } from '../../utils/kycStateMachine';
import {
  isValidIndianMobile,
  isValidVehicleReg,
  isValidVehicleYear,
  normalizeVehicleReg,
  sanitizeMobile,
} from '../../utils/validators';

type Nav = NativeStackNavigationProp<
  OnboardingStackParamList & AccountStackParamList,
  'VehicleDetails'
>;
type Route = RouteProp<OnboardingStackParamList & AccountStackParamList, 'VehicleDetails'>;

const FUEL_TYPES: KycFuelType[] = ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'];

export function VehicleDetailsScreen() {
  const ui = useUiText();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const isReupload = route.params?.isReupload;
  const fromRcTally = route.params?.fromRcTally;
  const inAccountFlow = route.params?.inAccountFlow;

  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const kycDrafts = useAppStore((s) => s.kycDrafts);
  const kycVehicle = useAppStore((s) => s.kycVehicle);
  const dlDoc = useAppStore((s) => s.kycDocuments.find((d) => d.type === 'DL'));
  const saveKycDraft = useAppStore((s) => s.saveKycDraft);
  const saveKycVehicleDetails = useAppStore((s) => s.saveKycVehicleDetails);

  const dlData = dlDoc?.extracted_data as DlExtractedData | undefined;
  const allowedClasses = useMemo(
    () => dlData?.allowed_classes ?? ['LMV', 'MCWG'],
    [dlData?.allowed_classes],
  );

  const [type, setType] = useState<VehicleType>(kycVehicle?.type ?? kycDrafts.vehicleType ?? 'cab');
  const [regNo, setRegNo] = useState(kycVehicle?.reg_no ?? kycDrafts.vehicleRegNo ?? '');
  const [make, setMake] = useState(kycVehicle?.make ?? kycDrafts.vehicleMake ?? '');
  const [model, setModel] = useState(kycVehicle?.model ?? kycDrafts.vehicleModel ?? '');
  const [year, setYear] = useState(
    kycVehicle?.year ? String(kycVehicle.year) : (kycDrafts.vehicleYear ?? '2022'),
  );
  const [fuel, setFuel] = useState<KycFuelType>(
    kycVehicle?.fuel ?? kycDrafts.vehicleFuel ?? 'Petrol',
  );
  const [colour, setColour] = useState(kycVehicle?.colour ?? kycDrafts.vehicleColour ?? '');
  const [ownership, setOwnership] = useState<VehicleOwnership>(
    kycVehicle?.ownership ?? kycDrafts.vehicleOwnership ?? 'OWN',
  );
  const [ownerMobile, setOwnerMobile] = useState(
    kycVehicle?.owner_mobile ?? kycDrafts.vehicleOwnerMobile ?? '',
  );
  const [ownerOtpSent, setOwnerOtpSent] = useState(false);
  const [ownerOtp, setOwnerOtp] = useState('');
  const [ownerConsentVerified, setOwnerConsentVerified] = useState(
    Boolean(kycVehicle?.owner_consent_verified),
  );
  const [declarationAccepted, setDeclarationAccepted] = useState(
    Boolean(kycVehicle?.declaration_accepted_at ?? kycDrafts.vehicleDeclarationAccepted),
  );
  const [attempted, setAttempted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const isMock = isMockKycProvider();

  const vehicleTypes: { key: VehicleType; label: string; kind: VehicleIconKind }[] = [
    { key: 'bike', label: t('kyc.vehicle.bike'), kind: 'bike' },
    { key: 'auto', label: t('kyc.vehicle.auto'), kind: 'auto' },
    { key: 'cab', label: t('kyc.vehicle.cab'), kind: 'car' },
  ];

  const dlCheck = checkDlAllowsVehicleType(allowedClasses, type);
  const cleanReg = normalizeVehicleReg(regNo);

  const handleSave = async () => {
    setAttempted(true);
    setError(undefined);
    if (!dlCheck.allowed) {
      setError(dlCheck.message);
      return;
    }
    if (!isValidVehicleReg(cleanReg)) {
      setError(t('kyc.vehicle.errReg'));
      return;
    }
    if (!make.trim() || !model.trim() || !colour.trim()) {
      setError(t('kyc.vehicle.errMakeModelColour'));
      return;
    }
    if (!isValidVehicleYear(year)) {
      setError(t('kyc.vehicle.errYear'));
      return;
    }
    if (
      ownership === 'BORROWED' &&
      ownerMobile.trim() &&
      !isValidIndianMobile(sanitizeMobile(ownerMobile))
    ) {
      setError(t('kyc.vehicle.errOwnerMobile'));
      return;
    }
    if (!declarationAccepted) {
      setError(t('kyc.vehicle.errDeclaration'));
      return;
    }

    setLoading(true);
    try {
      await saveKycVehicleDetails({
        type,
        reg_no: cleanReg,
        make: make.trim(),
        model: model.trim(),
        year: Number(year.trim()),
        fuel,
        colour: colour.trim(),
        ownership,
        owner_mobile:
          ownership === 'BORROWED' && ownerMobile.trim() ? sanitizeMobile(ownerMobile) : undefined,
        owner_consent_verified: ownership === 'BORROWED' ? ownerConsentVerified : undefined,
        declaration_accepted_at: new Date().toISOString(),
      });
      if (fromRcTally) {
        navigation.navigate('RcTally', { isReupload, inAccountFlow });
      } else {
        navigation.navigate('RcUpload', { isReupload, inAccountFlow });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('kyc.vehicle.errSave'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      header={
        <KycStepperHeader
          title={t('kyc.vehicle.title')}
          subtitle={t('kyc.vehicle.subtitle')}
          currentStep="VEHICLE"
          onBack={() => navigation.goBack()}
        />
      }
      footer={
        <AppButton
          label={fromRcTally ? t('kyc.vehicle.saveRerunTally') : t('kyc.vehicle.saveContinueRc')}
          variant="primary"
          icon="ArrowRight"
          loading={loading}
          disabled={!dlCheck.allowed}
          onPress={() => void handleSave()}
        />
      }
    >
      <FadeUp>
      <Card style={{ gap: spacing.sm }}>
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.label, { color: colors.textPrimary }]}
          >
            {t('kyc.vehicle.typeHeading')}
          </Text>
          <StatusChip
            label={t('kyc.vehicle.dlClassesChip', { classes: allowedClasses.join(', ') })}
            tone="info"
          />
        </View>

        <View style={[styles.typeRow, { gap: spacing.xs }]}>
          {vehicleTypes.map((item) => {
            const selected = type === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="radio"
                accessibilityLabel={item.label}
                accessibilityState={{ selected }}
                onPress={() => {
                  setType(item.key);
                  saveKycDraft({ vehicleType: item.key });
                  setError(undefined);
                }}
                style={[
                  styles.typeCard,
                  {
                    borderRadius: radii.sm,
                    borderWidth: selected ? 2 : 1,
                    borderColor: selected ? colors.primary : colors.inputBorder,
                    backgroundColor: selected ? colors.primarySoft : colors.inputFill,
                  },
                ]}
              >
                <VehicleIcon
                  kind={item.kind}
                  size={24}
                  color={selected ? colors.primary : colors.textSecondary}
                  accessibilityLabel={item.label}
                />
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[
                    typography.bodyStrong,
                    { color: selected ? colors.primary : colors.textPrimary, marginTop: 4 },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {!dlCheck.allowed ? (
          <Card tinted style={{ borderColor: colors.danger, borderWidth: 1 }}>
            <Text
              accessibilityRole="alert"
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.danger, fontWeight: '700' }]}
            >
              {dlCheck.message}
            </Text>
          </Card>
        ) : null}

        <TextField
          label={t('kyc.vehicle.regLabel')}
          placeholder="AP31EF4821"
          autoCapitalize="characters"
          leftIcon="CreditCard"
          value={regNo}
          error={
            attempted && !isValidVehicleReg(cleanReg) ? t('kyc.vehicle.regInvalid') : undefined
          }
          onChangeText={(txt) => {
            const norm = normalizeVehicleReg(txt);
            setRegNo(norm);
            saveKycDraft({ vehicleRegNo: norm });
            setError(undefined);
          }}
        />

        <TextField
          label={t('kyc.vehicle.makeLabel')}
          leftIcon="Car"
          placeholder="Maruti Suzuki"
          value={make}
          error={attempted && !make.trim() ? t('kyc.rc.required') : undefined}
          onChangeText={(txt) => {
            setMake(txt);
            saveKycDraft({ vehicleMake: txt });
          }}
        />

        <TextField
          label={t('kyc.vehicle.modelLabel')}
          leftIcon="CarFront"
          placeholder="Dzire Tour S"
          value={model}
          error={attempted && !model.trim() ? t('kyc.rc.required') : undefined}
          onChangeText={(txt) => {
            setModel(txt);
            saveKycDraft({ vehicleModel: txt });
          }}
        />

        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          <View style={{ flex: 1 }}>
            <TextField
              label={t('kyc.vehicle.yearLabel')}
              leftIcon="Calendar"
              placeholder="2022"
              keyboardType="number-pad"
              maxLength={4}
              value={year}
              error={
                attempted && !isValidVehicleYear(year) ? t('kyc.vehicle.yearInvalid') : undefined
              }
              onChangeText={(txt) => {
                const digits = txt.replace(/\D/g, '').slice(0, 4);
                setYear(digits);
                saveKycDraft({ vehicleYear: digits });
              }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <TextField
              label={t('kyc.vehicle.colourLabel')}
              leftIcon="Droplets"
              placeholder={ui("White")}
              value={colour}
              error={attempted && !colour.trim() ? t('kyc.rc.required') : undefined}
              onChangeText={(txt) => {
                setColour(txt);
                saveKycDraft({ vehicleColour: txt });
              }}
            />
          </View>
        </View>

        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.label, { color: colors.textPrimary }]}
        >
          {t('kyc.vehicle.fuelHeading')}
        </Text>
        <View style={styles.chipRow}>
          {FUEL_TYPES.map((f) => {
            const selected = fuel === f;
            return (
              <Pressable
                key={f}
                accessibilityRole="radio"
                accessibilityLabel={f}
                accessibilityState={{ selected }}
                onPress={() => {
                  setFuel(f);
                  saveKycDraft({ vehicleFuel: f });
                }}
                style={[
                  styles.chip,
                  {
                    borderRadius: radii.sm,
                    borderWidth: selected ? 2 : 1,
                    borderColor: selected ? colors.primary : colors.inputBorder,
                    backgroundColor: selected ? colors.primarySoft : colors.inputFill,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[
                    typography.caption,
                    { color: selected ? colors.primary : colors.textPrimary, fontWeight: selected ? '600' : '500' },
                  ]}
                >
                  {f}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[
            typography.label,
            { color: colors.textPrimary, marginTop: spacing.xs },
          ]}
        >
          {t('kyc.vehicle.ownershipHeading')}
        </Text>
        <GlassSegmented
          value={ownership}
          onChange={(next) => {
            setOwnership(next);
            saveKycDraft({ vehicleOwnership: next });
          }}
          options={[
            { value: 'OWN', label: t('kyc.vehicle.ownVehicle') },
            { value: 'BORROWED', label: t('kyc.vehicle.borrowedVehicle') },
          ]}
        />

        {ownership === 'BORROWED' ? (
          <Card tinted style={{ gap: spacing.xs }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.bodyStrong, { color: colors.textPrimary }]}
            >
              {t('kyc.vehicle.borrowedTitle')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {t('kyc.vehicle.borrowedBody')}
            </Text>
            <TextField
              label={t('kyc.vehicle.ownerMobileLabel')}
              prefixText="+91"
              placeholder="9849011223"
              keyboardType="phone-pad"
              maxLength={10}
              value={ownerMobile}
              onChangeText={(txt) => {
                const clean = sanitizeMobile(txt);
                setOwnerMobile(clean);
                saveKycDraft({ vehicleOwnerMobile: clean });
              }}
            />
            {isValidIndianMobile(sanitizeMobile(ownerMobile)) && !ownerConsentVerified ? (
              <View style={{ gap: spacing.xs }}>
                <AppButton
                  label={
                    ownerOtpSent ? t('kyc.vehicle.resendOwnerOtp') : t('kyc.vehicle.sendOwnerOtp')
                  }
                  variant="secondary"
                  onPress={() => setOwnerOtpSent(true)}
                />
                {ownerOtpSent ? (
                  <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <TextField
                        label={
                          process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode()
                            ? `${t('kyc.vehicle.ownerOtpLabel')} (Demo: 123456)`
                            : t('kyc.vehicle.ownerOtpLabel')
                        }
                        keyboardType="number-pad"
                        maxLength={6}
                        value={ownerOtp}
                        onChangeText={setOwnerOtp}
                      />
                    </View>
                    <AppButton
                      label={t('kyc.vehicle.verifyOwnerCta')}
                      variant="primary"
                      onPress={() => {
                        if (ownerOtp.trim() === '123456') {
                          setOwnerConsentVerified(true);
                        } else {
                          setError(t('kyc.identity.errOtp6'));
                        }
                      }}
                    />
                  </View>
                ) : null}
              </View>
            ) : ownerConsentVerified ? (
              <StatusChip label={t('kyc.vehicle.ownerVerifiedChip')} tone="online" />
            ) : null}
          </Card>
        ) : null}

        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={
            ownership === 'BORROWED'
              ? t('kyc.vehicle.declarationBorrowed')
              : t('kyc.vehicle.declarationOwn')
          }
          accessibilityState={{ checked: declarationAccepted }}
          onPress={() => {
            const next = !declarationAccepted;
            setDeclarationAccepted(next);
            saveKycDraft({ vehicleDeclarationAccepted: next });
            setError(undefined);
          }}
          style={styles.consentRow}
        >
          <View
            style={[
              styles.checkbox,
              {
                borderColor: declarationAccepted ? colors.primary : colors.inputBorder,
                backgroundColor: declarationAccepted ? colors.primary : colors.inputFill,
              },
            ]}
          >
            {declarationAccepted ? <Icon name="Check" size={16} color={colors.onPrimary} /> : null}
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary, flex: 1 }]}
          >
            {ownership === 'BORROWED'
              ? t('kyc.vehicle.declarationBorrowed')
              : t('kyc.vehicle.declarationOwn')}
          </Text>
        </Pressable>

        {error ? (
          <Text
            accessibilityRole="alert"
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.danger }]}
          >
            {error}
          </Text>
        ) : null}

        {isMock && process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
          <Card tinted style={{ gap: spacing.xs }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
            >{ui("Demo Presets")}</Text>
            <View style={styles.chipRow}>
              <AppButton
                label="Valid Cab (AP31EF4821)"
                variant="ghost"
                style={styles.presetBtn}
                onPress={() => {
                  setType('cab');
                  setRegNo('AP31EF4821');
                  setMake('Maruti Suzuki');
                  setModel('Dzire Tour S');
                  setYear('2022');
                  setFuel('Petrol');
                  setColour('White');
                  setOwnership('OWN');
                  setDeclarationAccepted(true);
                }}
              />
              <AppButton
                label="Borrowed Cab (KA01AB1234)"
                variant="ghost"
                style={styles.presetBtn}
                onPress={() => {
                  setType('cab');
                  setRegNo('KA01AB1234');
                  setMake('Maruti Suzuki');
                  setModel('Dzire Tour S');
                  setYear('2023');
                  setFuel('CNG');
                  setColour('White');
                  setOwnership('BORROWED');
                  setDeclarationAccepted(true);
                }}
              />
            </View>
          </Card>
        ) : null}
      </Card>
      </FadeUp>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  typeRow: {
    flexDirection: 'row',
  },
  typeCard: {
    flex: 1,
    minHeight: 74,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetBtn: {
    paddingHorizontal: 6,
  },
});