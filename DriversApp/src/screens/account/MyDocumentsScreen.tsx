import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { DocumentPreviewModal } from '../../components/guided/DocumentPreviewModal';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton, Card, ScreenContainer, ScreenHeader, Icon } from '../../components';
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
import { accountDocuments } from '../../utils/accountDocuments';

type Props = NativeStackScreenProps<AccountStackParamList, 'MyDocuments'>;

export function MyDocumentsScreen({ navigation }: Props) {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  useHardwareBackFallback(navigation, 'Account');
  const { t } = useTranslation();

  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const driver = useAppStore((s) => s.driver);
  const draft = useAppStore((s) => s.kycDrafts.manualKyc);
  const [preview, setPreview] = useState<{uri: string; title: string}>();
  const visibleDocuments = accountDocuments(kycDocuments.filter(d => d.driver_id === driver?.id));
  const kycVehicle = useAppStore((s) => s.kycVehicle);
  const kycProfile = useAppStore((s) => s.kycProfile);
  const demoApproveKyc = useAppStore((s) => s.demoApproveKyc);
  const showToast = useAppStore((s) => s.showToast);
  const isMock = isDemoMode() && isMockKycProvider();
  const needsRestoration =
    kycProfile.vehicle_change_pending || kycDocuments.some((d) => d.status !== 'VERIFIED');

  const handleDemoRestore = async () => {
    await demoApproveKyc();
    showToast('Demo KYC approved & restored!', 'success');
  };

  const compliance = evaluateOngoingKycCompliance({
    documents: kycDocuments,
    vehicle: kycVehicle ?? undefined,
    vehicleChangePending: kycProfile.vehicle_change_pending,
  });

  const openRenewScreen = (docType: KycDocumentType) => {
    switch (docType) {
      case 'PAN':
      case 'AADHAAR':
        navigation.navigate('AadhaarVerification', {
          isReupload: true,
          identityType: docType,
          chooseIdentity: true,
        });
        break;
      case 'DL':
        navigation.navigate('DrivingLicenseVerification', { isReupload: true });
        break;
      case 'VEHICLE':
      case 'PHOTOS':
        navigation.navigate('VehicleInformation', { isReupload: true, vehicleDocument: docType });
        break;
      case 'FITNESS':
      case 'INSURANCE':
      case 'PUC':
      case 'PERMIT':
        navigation.navigate('VehicleInformation', { isReupload: true, vehicleDocument: docType });
        break;
      case 'RC':
        navigation.navigate('VehicleInformation', { isReupload: true });
        break;
    }
  };

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t('account.myDocuments')}
          onBack={() => safeGoBack(navigation, 'Account')}
        />
      }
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
          >
            {ui('Ride Acceptance Blocked')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary }]}
          >
            {compliance.blockReason}
          </Text>
          {compliance.blockDocType ? (
            <AppButton
              label={ui('Renew Document Now')}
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
          >
            {ui('Upcoming Expiry Reminder')}
          </Text>
          {compliance.reminders.map((rem) => (
            <Text
              key={rem.key}
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              â€¢ {rem.label} expires in {rem.daysLeft} days ({rem.expiryDate})
            </Text>
          ))}
        </Card>
      ) : null}

      <FadeUp>
        <Card style={{ marginBottom: spacing.md, paddingVertical: 4 }}>
          {visibleDocuments.map(({ doc, title, type, hint }, index) => {
            const meta = getKycDocStatusMeta(doc?.status ?? 'NOT_STARTED');
            const status = doc?.status === 'RE_SUBMITTED' ? 'Under review' : meta.label;
            const tone =
              doc?.status === 'VERIFIED'
                ? colors.online
                : doc?.status === 'FAILED' || doc?.status === 'EXPIRED'
                  ? colors.danger
                  : colors.textSecondary;
            const detail =
              doc?.reject_reason ||
              (doc?.expiry_date
                ? 'Expires ' + doc.expiry_date
                : type === 'PHOTOS'
                  ? null
                  : doc?.masked_number);
            const icon = (['ShieldCheck', 'CreditCard', 'FileText', 'CarFront'] as const)[index] ?? 'FileText';
            const record = doc?.uploaded_files;
            const fallback = draft?.submittedAt && doc ? (type === 'AADHAAR' ? [draft.aadhaarFrontUri, draft.aadhaarBackUri] : type === 'PAN' ? [draft.panFrontUri] : type === 'DL' ? [draft.licenseFrontUri, draft.licenseBackUri] : type === 'RC' ? [draft.rcFrontUri, draft.rcBackUri] : type === 'PHOTOS' || type === 'VEHICLE' ? [draft.frontViewUri, draft.rearViewUri, draft.sideViewUri] : [type === 'FITNESS' ? draft.fitnessUri : type === 'INSURANCE' ? draft.insuranceUri : type === 'PUC' ? draft.pucUri : draft.permitUri]) : [];
            const attachments = [record?.front_uri ?? fallback[0], record?.back_uri ?? fallback[1], record?.extra_uri ?? fallback[2]];

            return (
              <View key={title}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={[title, status, detail].filter(Boolean).join(', ')}
                accessibilityHint={
                  index === 3 ? 'Update vehicle details and photos' : 'Re-upload ' + hint
                }
                onPress={() => openRenewScreen(type)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 72,
                  paddingVertical: 12,
                  borderTopWidth: index ? StyleSheet.hairlineWidth : 0,
                  borderTopColor: colors.border,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <View
                  style={{
                    height: 38,
                    width: 38,
                    borderRadius: 12,
                    backgroundColor: colors.surfaceTinted,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name={icon} size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                    {type === 'RC' ? 'Vehicle RC' : title}
                  </Text>
                  <View
                    style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 }}
                  >
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tone }} />
                    <Text style={[typography.caption, { color: tone }]}>{status}</Text>
                    {!!detail && (
                      <Text style={[typography.caption, { color: colors.textSecondary }]}>
                        {detail}
                      </Text>
                    )}
                  </View>
                </View>
                <Icon name="ChevronRight" color={colors.textSecondary} size={18} />
              </Pressable>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 12 }}>
                {attachments.map((uri, angle) => {
                  if (!uri) return null;
                  const label = type === 'PHOTOS' || type === 'VEHICLE'
                    ? ['Front', 'Rear', 'Side'][angle]
                    : ['AADHAAR', 'DL', 'RC'].includes(type) ? ['Front', 'Back', 'Additional'][angle] : 'Document';
                  const isPdf = uri.toLowerCase().split(/[?#]/)[0].endsWith('.pdf');
                  const isMockCapture = uri.startsWith('camera://');
                  return (
                    <Pressable
                      key={`${angle}-${uri}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${title} ${label} preview`}
                      onPress={() => setPreview({ uri, title: `${title} - ${label}` })}
                      style={{ width: '47%', gap: 6, padding: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.surfaceTinted }}
                    >
                      {isPdf || isMockCapture ? (
                        <View style={{ height: 110, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                          <Icon name={isPdf ? 'FileText' : 'FileCheck'} size={36} color={colors.primary} />
                          <Text style={[typography.caption, { color: colors.textSecondary }]}>{isPdf ? 'PDF document' : 'Demo capture'}</Text>
                        </View>
                      ) : (
                        <Image source={{ uri }} resizeMode="contain" style={{ width: '100%', height: 110, borderRadius: 6 }} />
                      )}
                      <Text style={[typography.caption, { color: colors.textPrimary, textAlign: 'center' }]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <AppButton
                variant="secondary"
                label={!doc ? 'Upload document' : 'Reupload document'}
                icon="RefreshCw"
                onPress={() => openRenewScreen(type)}
              />
              </View>
            );
          })}
        </Card>
      </FadeUp>
      {isMock && (compliance.blocked || needsRestoration) ? (
        <AppButton
          label={ui('Demo: Approve & Restore KYC')}
          variant="secondary"
          icon="BadgeCheck"
          onPress={() => void handleDemoRestore()}
        />
      ) : null}
      {driver?.avatarUri ? <AppButton label="View saved selfie" variant="secondary" onPress={() => setPreview({uri: driver.avatarUri!, title: 'Saved selfie'})} /> : null}
      <DocumentPreviewModal uri={preview?.uri} title={preview?.title ?? 'Document'} onClose={() => setPreview(undefined)} />
    </ScreenContainer>
  );
}
