import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
  VehicleIcon,
} from '../../components';
import { getKycDocStatusMeta } from '../../components/kyc/KycStepperHeader';
import { isDemoMode } from '../../config/policy';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import {
  pushScreen,
  safeGoBack,
  useHardwareBackFallback,
} from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { isMockKycProvider } from '../../services/kyc';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { KycDocumentType } from '../../types';
import { KYC_DOC_META } from '../../utils/kycStateMachine';

type Props = NativeStackScreenProps<AccountStackParamList, 'ChangeVehicle'>;

const STAGE_B_DOCS: KycDocumentType[] = ['VEHICLE', 'RC', 'PHOTOS'];

export function ChangeVehicleScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  useHardwareBackFallback(navigation, 'Account');

  const driver = useAppStore((s) => s.driver);
  const kycVehicle = useAppStore((s) => s.kycVehicle);
  const kycProfile = useAppStore((s) => s.kycProfile);
  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const startVehicleChangeFlow = useAppStore((s) => s.startVehicleChangeFlow);
  const demoApproveKyc = useAppStore((s) => s.demoApproveKyc);
  const showToast = useAppStore((s) => s.showToast);

  const [confirmVisible, setConfirmVisible] = useState(false);

  const vehicleType = kycVehicle?.type ?? driver?.vehicle?.type ?? 'cab';
  const vehicleKind =
    vehicleType === 'bike' ? 'bike' : vehicleType === 'auto' ? 'auto' : 'car';
  const regNo = kycVehicle?.reg_no ?? driver?.vehicle?.registrationNumber ?? '—';
  const makeModel = kycVehicle
    ? `${kycVehicle.make} ${kycVehicle.model}`.trim()
    : driver?.vehicle?.model ?? t('account.changeVehicle.noVehicleAssigned');
  const fuelLabel = kycVehicle?.fuel ?? 'PETROL';
  const colourLabel = kycVehicle?.colour ?? driver?.vehicle?.color ?? '—';

  const stageBDocs = kycDocuments.filter((d) => STAGE_B_DOCS.includes(d.type));
  const changePending = Boolean(kycProfile.vehicle_change_pending);
  const isMock = isMockKycProvider();

  const openStageStep = (docType: KycDocumentType) => {
    if (docType === 'RC') {
      pushScreen(navigation, 'RcUpload', { isReupload: true, inAccountFlow: true });
    } else if (docType === 'PHOTOS') {
      pushScreen(navigation, 'VehiclePhotos', { isReupload: true, inAccountFlow: true });
    } else {
      pushScreen(navigation, 'VehicleDetails', { isReupload: true, inAccountFlow: true });
    }
  };

  const handleConfirmVehicleChange = () => {
    setConfirmVisible(false);
    startVehicleChangeFlow();
    showToast(t('account.changeVehicle.startedToast'), 'info');
    pushScreen(navigation, 'VehicleDetails', { isReupload: true, inAccountFlow: true });
  };

  const handleDemoRestore = async () => {
    await demoApproveKyc();
    showToast(t('account.changeVehicle.demoRestoredToast'), 'success');
  };

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t('account.changeVehicle.title')}
          onBack={() => safeGoBack(navigation, 'Account')}
        />
      }
      footer={
        <View style={{ gap: spacing.xs }}>
          <AppButton
            label={
              changePending
                ? t('account.changeVehicle.continueCta')
                : t('account.changeVehicle.startCta')
            }
            variant="primary"
            icon="Car"
            onPress={() => {
              if (changePending) {
                openStageStep('VEHICLE');
              } else {
                setConfirmVisible(true);
              }
            }}
          />
          {isMock &&
          process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
          isDemoMode() &&
          changePending ? (
            <AppButton
              label={t('account.changeVehicle.demoApproveCta')}
              variant="secondary"
              icon="BadgeCheck"
              onPress={() => void handleDemoRestore()}
            />
          ) : null}
        </View>
      }
    >
      {/* Current Registered Vehicle Card */}
      <FadeUp>
      <Card hero style={{ gap: spacing.sm, marginBottom: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: colors.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <VehicleIcon
              kind={vehicleKind}
              size={24}
              color={colors.primary}
              accessibilityLabel={makeModel}
            />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.sectionTitle, { color: colors.textPrimary }]}
            >
              {makeModel}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {regNo} • {vehicleType.toUpperCase()}
            </Text>
          </View>
          <StatusChip
            label={
              changePending
                ? t('account.changeVehicle.pendingChip')
                : t('account.changeVehicle.verifiedChip')
            }
            tone={changePending ? 'warning' : 'online'}
          />
        </View>

        <ListRow
          title={t('account.changeVehicle.regNumberLabel')}
          right={
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {regNo}
            </Text>
          }
        />
        <ListRow
          title={t('account.changeVehicle.fuelColorLabel')}
          hideDivider
          right={
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {fuelLabel} • {colourLabel}
            </Text>
          }
        />
      </Card>
      </FadeUp>

      {changePending ? (
        <Card
          tinted
          style={{
            gap: spacing.xs,
            marginBottom: spacing.md,
            borderColor: colors.warning,
            borderWidth: 1,
          }}
        >
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.warning }]}>
            {t('account.changeVehicle.pendingBannerTitle')}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.textSecondary }]}>
            {t('account.changeVehicle.pendingBannerBody')}
          </Text>
        </Card>
      ) : (
        <Card tinted style={{ gap: spacing.xs, marginBottom: spacing.md }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
            {t('account.changeVehicle.howItWorksTitle')}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.textSecondary }]}>
            {t('account.changeVehicle.howItWorksBody')}
          </Text>
        </Card>
      )}

      {/* Stage B Steps */}
      <FadeUp delay={200}>
      <Card style={{ gap: spacing.xs }}>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.sectionTitle, { color: colors.textPrimary }]}>
          {t('account.changeVehicle.stepsTitle')}
        </Text>
        {stageBDocs.map((doc, idx) => {
          const meta = getKycDocStatusMeta(doc.status);
          return (
            <ListRow
              key={doc.id}
              title={KYC_DOC_META[doc.type].title}
              subtitle={doc.masked_number ?? meta.label}
              icon={doc.type === 'RC' ? 'FileText' : doc.type === 'PHOTOS' ? 'Camera' : 'Car'}
              iconTone={doc.status === 'VERIFIED' ? 'online' : 'warning'}
              hideDivider={idx === stageBDocs.length - 1}
              right={<StatusChip label={meta.label} tone={meta.tone} />}
              onPress={() => openStageStep(doc.type)}
            />
          );
        })}
      </Card>
      </FadeUp>

      <BottomSheet visible={confirmVisible} onClose={() => setConfirmVisible(false)}>
        <View style={{ gap: spacing.sm }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            {t('account.changeVehicle.confirmTitle')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {t('account.changeVehicle.confirmBody')}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <AppButton
              label={t('common.cancel')}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => setConfirmVisible(false)}
            />
            <AppButton
              label={t('account.changeVehicle.confirmCta')}
              variant="primary"
              style={{ flex: 1 }}
              onPress={handleConfirmVehicleChange}
            />
          </View>
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}