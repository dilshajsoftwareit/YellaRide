import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
} from '../../components';
import { getKycDocStatusMeta } from '../../components/kyc/KycStepperHeader';
import { isDemoMode } from '../../config/policy';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { isMockKycProvider } from '../../services/kyc';
import { evaluateOngoingKycCompliance } from '../../services/kyc/ongoingKycMonitor';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { KycDocumentType } from '../../types';
import { KYC_DOC_META } from '../../utils/kycStateMachine';

type Props = NativeStackScreenProps<AccountStackParamList, 'MyDocuments'>;

export function MyDocumentsScreen({ navigation }: Props) {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  useHardwareBackFallback(navigation, 'Account');
  const { t } = useTranslation();

  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const kycVehicle = useAppStore((s) => s.kycVehicle);
  const kycProfile = useAppStore((s) => s.kycProfile);
  const runVahanResync = useAppStore((s) => s.runVahanResync);
  const demoApproveKyc = useAppStore((s) => s.demoApproveKyc);
  const showToast = useAppStore((s) => s.showToast);
  const isMock = isMockKycProvider();
  const needsRestoration =
    kycProfile.vehicle_change_pending || kycDocuments.some((d) => d.status !== 'VERIFIED');

  const handleDemoRestore = async () => {
    await demoApproveKyc();
    showToast('Demo KYC approved & restored!', 'success');
  };

  const [syncing, setSyncing] = useState(false);

  const compliance = evaluateOngoingKycCompliance({
    documents: kycDocuments,
    vehicle: kycVehicle ?? undefined,
    vehicleChangePending: kycProfile.vehicle_change_pending,
  });

  const openRenewScreen = (docType: KycDocumentType) => {
    switch (docType) {
      case 'AADHAAR':
      case 'PAN':
      case 'DL':
        navigation.navigate('IdentityVerification', { isReupload: true, inAccountFlow: true, reuploadDocType: docType });
        break;
      case 'VEHICLE':
        navigation.navigate('VehicleDetails', { isReupload: true, inAccountFlow: true });
        break;
      case 'RC':
        navigation.navigate('RcUpload', { isReupload: true, inAccountFlow: true });
        break;
      case 'PHOTOS':
        navigation.navigate('VehiclePhotos', { isReupload: true, inAccountFlow: true });
        break;
    }
  };

  const handleVahanResync = async () => {
    setSyncing(true);
    try {
      const res = await runVahanResync();
      if (res) {
        showToast(
          res.rc_status === 'ACTIVE'
            ? `VAHAN re-sync OK: ${res.reg_no} is ACTIVE`
            : `VAHAN alert: RC status is ${res.rc_status}`,
          res.rc_status === 'ACTIVE' ? 'success' : 'danger',
        );
      }
    } catch {
      showToast(t('system.genericErrorBody'), 'warning');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('account.myDocuments')} onBack={() => safeGoBack(navigation, 'Account')} />}
    >
      {compliance.blocked ? (
        <Card
          tinted
          style={{
            gap: spacing.xs,
            marginBottom: spacing.md,
            borderColor: colors.danger,
            borderWidth: 1,
          }}
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.bodyStrong, { color: colors.danger }]}
          >{ui("Ride Acceptance Blocked")}</Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary }]}
          >
            {compliance.blockReason}
          </Text>
          {compliance.blockDocType ? (
            <AppButton
              label={ui("Renew Document Now")}
              variant="danger"
              icon="RefreshCw"
              onPress={() => openRenewScreen(compliance.blockDocType!)}
            />
          ) : null}
        </Card>
      ) : compliance.reminders.length > 0 ? (
        <Card
          tinted
          style={{
            gap: spacing.xs,
            marginBottom: spacing.md,
            borderColor: colors.warning,
            borderWidth: 1,
          }}
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.bodyStrong, { color: colors.warning }]}
          >{ui("Upcoming Expiry Reminder")}</Text>
          {compliance.reminders.map((rem) => (
            <Text
              key={rem.key}
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              • {rem.label} expires in {rem.daysLeft} days ({rem.expiryDate})
            </Text>
          ))}
        </Card>
      ) : null}

      <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
        {kycDocuments.map((doc, index) => {
          const meta = getKycDocStatusMeta(doc.status);
          const isStageADoc = doc.type === 'AADHAAR' || doc.type === 'PAN' || doc.type === 'DL';
          const source = (doc.extracted_data as { source?: string } | undefined)?.source;
          const isDigiLocker = source === 'DIGILOCKER' || doc.provider_ref?.startsWith('DLOCKER');
          const isManualUpload = source === 'MANUAL_UPLOAD';
          const needsAttention =
            doc.status === 'EXPIRED' || doc.status === 'FAILED' || doc.status === 'NEEDS_REVIEW';
          const badgeLabel =
            isStageADoc && (doc.status === 'VERIFIED' || (doc.status === 'RE_SUBMITTED' && Boolean(doc.verified_at)))
              ? isDigiLocker
                ? 'Verified via DigiLocker'
                : 'Verified Manually'
              : isStageADoc && isManualUpload
                ? 'Uploaded for Admin Review'
                : meta.label;
          const uploadNote =
            doc.uploaded_files?.front_uri && doc.uploaded_files?.back_uri
              ? ' • Front & back uploaded'
              : doc.uploaded_files?.front_uri
                ? ' • Document uploaded'
                : '';
          return (
            <FadeUp key={doc.id} delay={index * 80} distance={14}>
            <Card tinted={needsAttention} style={{ gap: spacing.xs }}>
              <ListRow
                title={KYC_DOC_META[doc.type].title}
                subtitle={`${doc.masked_number ?? 'On file'}${doc.expiry_date ? ` • Exp: ${doc.expiry_date}` : ''}${uploadNote}`}
                icon="FileText"
                iconTone={needsAttention ? 'warning' : 'online'}
                hideDivider
                right={<StatusChip label={badgeLabel} tone={meta.tone} />}
              />
              <AppButton
                label={needsAttention ? 'Renew / Fix document' : isStageADoc ? 'Re-upload identity documents' : 'Re-upload document'}
                variant={needsAttention ? 'primary' : 'secondary'}
                icon="RefreshCw"
                onPress={() => Alert.alert(
                  'Re-upload document?',
                  isStageADoc ? 'Identity documents are submitted together. Have your Aadhaar, PAN and driving licence ready, including the replacement images.' : 'Replacing a document may require verification again. Continue only if you have the updated document ready.',
                  [{ text: 'Cancel', style: 'cancel' }, { text: 'Continue', onPress: () => openRenewScreen(doc.type) }],
                )}
              />
            </Card>
            </FadeUp>
          );
        })}
      </View>

      {kycVehicle ? (
        <Card style={{ gap: spacing.xs, marginBottom: spacing.md }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.subtitle, { color: colors.textPrimary }]}
          >
            Active Vehicle & RC Dates ({kycVehicle.reg_no})
          </Text>
          <ListRow title={ui("RC Status")} subtitle={kycVehicle.rc_status ?? 'ACTIVE'} icon="ShieldCheck" />
          <ListRow title={ui("Fitness Expiry")} subtitle={kycVehicle.fitness_exp ?? '—'} icon="Calendar" />
          <ListRow title={ui("Insurance Expiry")} subtitle={kycVehicle.insurance_exp ?? '—'} icon="Calendar" />
          <ListRow title={ui("Permit Expiry")} subtitle={kycVehicle.permit_exp ?? '—'} icon="Calendar" />
          <ListRow title={ui("PUC Expiry")} subtitle={kycVehicle.puc_exp ?? '—'} icon="Calendar" hideDivider />
        </Card>
      ) : null}

      <Card style={{ gap: spacing.xs }}>
        <AppButton
          label="Run Periodic VAHAN Re-sync"
          variant="secondary"
          icon="RefreshCw"
          loading={syncing}
          onPress={() => void handleVahanResync()}
        />
        {isMock &&
        process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
        isDemoMode() &&
        (compliance.blocked || needsRestoration) ? (
          <AppButton
            label={ui("Demo: Approve & Restore KYC")}
            variant="secondary"
            icon="BadgeCheck"
            onPress={() => void handleDemoRestore()}
          />
        ) : null}
      </Card>
    </ScreenContainer>
  );
}