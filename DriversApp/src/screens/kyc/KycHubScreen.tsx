import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  ListRow,
  ProgressBar,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { getKycDocStatusMeta, KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { OnboardingStackParamList } from '../../navigation/types';
import { isMockKycProvider } from '../../services/kyc';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { KycDocumentType } from '../../types';
import {
  canSubmitKycProfile,
  getLockedDocReason,
  isDocCompletedForProgression,
  KYC_DOC_META,
  KYC_STAGE_ORDER,
} from '../../utils/kycStateMachine';

type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'KycHub'>;

export function KycHubScreen() {
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const driver = useAppStore((s) => s.driver);
  const kycProfile = useAppStore((s) => s.kycProfile);
  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const kycDrafts = useAppStore((s) => s.kycDrafts);
  const demoApproveKyc = useAppStore((s) => s.demoApproveKyc);
  const logout = useAppStore((s) => s.logout);
  const showToast = useAppStore((s) => s.showToast);
  const isMock =
    process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isMockKycProvider() && isDemoMode();
  const selfieVerified = Boolean(kycDrafts.selfieLivenessVerified && driver?.avatarUri);
  const trainingDone = Boolean(driver?.trainingCompleted);

  const handleDemoApprove = async () => {
    await demoApproveKyc();
    showToast('Demo KYC approved!', 'success');
    navigation.navigate('KycApproved');
  };

  const identityCompleted = (['AADHAAR', 'PAN', 'DL'] as KycDocumentType[]).every((type) => {
    const d = kycDocuments.find((item) => item.type === type);
    return Boolean(d && isDocCompletedForProgression(d.status));
  });
  const vehicleCompletedCount = (['VEHICLE', 'RC', 'PHOTOS'] as KycDocumentType[]).filter(
    (type) => {
      const d = kycDocuments.find((item) => item.type === type);
      return Boolean(d && isDocCompletedForProgression(d.status));
    },
  ).length;
  const completedCount = (identityCompleted ? 1 : 0) + vehicleCompletedCount;
  const totalCount = 4;
  const readyToSubmit = canSubmitKycProfile(kycDocuments);

  const openDocumentStage = (docType: KycDocumentType, lockedReason: string | null) => {
    if (lockedReason) {
      showToast(lockedReason, 'warning');
      return;
    }
    const doc = kycDocuments.find((d) => d.type === docType);
    const isReupload = doc?.status === 'FAILED' || doc?.status === 'EXPIRED';
    switch (docType) {
      case 'AADHAAR':
      case 'PAN':
      case 'DL':
        navigation.navigate('IdentityVerification', { isReupload });
        break;
      case 'VEHICLE':
        navigation.navigate('VehicleDetails', { isReupload });
        break;
      case 'RC':
        navigation.navigate('RcUpload', { isReupload });
        break;
      case 'PHOTOS':
        navigation.navigate('VehiclePhotos', { isReupload });
        break;
    }
  };

  const nextActionDoc = KYC_STAGE_ORDER.find((type) => {
    const doc = kycDocuments.find((d) => d.type === type);
    return !doc || !isDocCompletedForProgression(doc.status);
  });
  const identityDocFailed = (['AADHAAR', 'PAN', 'DL'] as KycDocumentType[]).some((type) => {
    const s = kycDocuments.find((d) => d.type === type)?.status;
    return s === 'FAILED' || s === 'EXPIRED';
  });
  const stageBStepNums: Record<'VEHICLE' | 'RC' | 'PHOTOS', number> = {
    VEHICLE: 2,
    RC: 3,
    PHOTOS: 4,
  };

  const stageBTitle = (type: 'VEHICLE' | 'RC' | 'PHOTOS') =>
    type === 'VEHICLE'
      ? t('kyc.vehicle.title')
      : type === 'RC'
        ? t('kyc.rc.uploadTitle')
        : t('kyc.photos.title');

  const identityChipLabel = (type: 'PAN' | 'AADHAAR' | 'DL') => {
    const doc = kycDocuments.find((d) => d.type === type)!;
    const isPendingManual =
      doc.status === 'NEEDS_REVIEW' || (doc.status === 'RE_SUBMITTED' && !doc.verified_at);
    const suffix =
      doc.status === 'VERIFIED' || (doc.status === 'RE_SUBMITTED' && Boolean(doc.verified_at))
        ? t('kyc.common.verified')
        : isPendingManual
          ? t('kyc.common.needsReview')
          : doc.status === 'FAILED' || doc.status === 'EXPIRED'
            ? t('kyc.hub.issueTag')
            : t('kyc.common.pending');
    return `${KYC_DOC_META[type].shortLabel}: ${suffix}`;
  };

  return (
    <ScreenContainer
      header={
        <KycStepperHeader
          title={t('kyc.hub.title')}
          subtitle={
            driver?.name
              ? t('kyc.hub.partnerSubtitle', { name: driver.name })
              : t('kyc.hub.defaultSubtitle')
          }
          right={
            <AppButton
              label={t('kyc.common.logout')}
              variant="ghost"
              onPress={() => void logout()}
            />
          }
        />
      }
      footer={
        <View style={{ gap: spacing.xs }}>
          {readyToSubmit && selfieVerified && trainingDone ? (
            <AppButton
              label={t('kyc.hub.continueReviewCta')}
              variant="primary"
              icon="ArrowRight"
              onPress={() => navigation.navigate('KycReviewSubmit')}
            />
          ) : readyToSubmit && !selfieVerified ? (
            <AppButton
              label={t('onboarding.selfieTitle')}
              variant="primary"
              icon="Camera"
              onPress={() => navigation.navigate('Selfie')}
            />
          ) : readyToSubmit && !trainingDone ? (
            <AppButton
              label={t('onboarding.trainingTitle')}
              variant="primary"
              icon="ShieldCheck"
              onPress={() => navigation.navigate('Training')}
            />
          ) : !identityCompleted ? (
            <AppButton
              label={t('kyc.hub.continueIdentityCta')}
              variant="primary"
              icon="ShieldCheck"
              onPress={() => openDocumentStage('AADHAAR', null)}
            />
          ) : nextActionDoc ? (
            <AppButton
              label={t('kyc.hub.continueStepCta', {
                title:
                  nextActionDoc === 'VEHICLE' ||
                  nextActionDoc === 'RC' ||
                  nextActionDoc === 'PHOTOS'
                    ? stageBTitle(nextActionDoc)
                    : KYC_DOC_META[nextActionDoc].title,
              })}
              variant="primary"
              icon="ArrowRight"
              onPress={() => openDocumentStage(nextActionDoc, null)}
            />
          ) : null}
          {kycProfile.overall_status !== 'INCOMPLETE' ? (
            <AppButton
              label={t('kyc.hub.viewStatusCta')}
              variant="secondary"
              icon="Clock"
              onPress={() => navigation.navigate('KycStatus')}
            />
          ) : null}
          {isMock ? (
            <AppButton
              label="Demo: Approve KYC"
              variant="secondary"
              icon="BadgeCheck"
              onPress={() => void handleDemoApprove()}
            />
          ) : null}
        </View>
      }
    >
      <Card hero animateIn style={{ gap: spacing.sm, marginBottom: spacing.md }}>
        <View style={styles.heroTop}>
          <IconBadge
            icon={readyToSubmit ? 'BadgeCheck' : 'ShieldCheck'}
            tone={readyToSubmit ? 'online' : 'primary'}
            size={48}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.subtitle, { color: colors.textPrimary }]}
            >
              {readyToSubmit
                ? t('kyc.hub.allReadyTitle')
                : t('kyc.hub.progressTitle', { completed: completedCount, total: totalCount })}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {t('kyc.hub.progressBody')}
            </Text>
          </View>
        </View>
        <ProgressBar
          progress={completedCount / totalCount}
          tone={readyToSubmit ? 'online' : 'primary'}
          height={8}
        />
        <View style={styles.chipLine}>
          <StatusChip
            label={t('kyc.hub.stageAChip', { count: identityCompleted ? 1 : 0 })}
            tone={identityCompleted ? 'online' : 'info'}
          />
          <StatusChip
            label={t('kyc.hub.stageBChip', { count: vehicleCompletedCount })}
            tone="accent"
          />
        </View>
      </Card>

      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[
          typography.caption,
          { color: colors.textSecondary, fontWeight: '700', marginBottom: spacing.xs },
        ]}
      >
        {t('kyc.hub.stageAHeading')}
      </Text>
      <View style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        <Card style={{ gap: spacing.xs }}>
          <ListRow
            title={t('kyc.hub.identityRowTitle')}
            subtitle={
              identityCompleted
                ? t('kyc.hub.identityDoneSub')
                : identityDocFailed
                  ? t('kyc.hub.identityFailedSub')
                  : t('kyc.hub.identityPendingSub')
            }
            icon="ShieldCheck"
            iconTone={identityCompleted ? 'online' : identityDocFailed ? 'danger' : 'primary'}
            hideDivider
            right={
              <StatusChip
                label={
                  identityCompleted
                    ? (kycDocuments.find((d) => d.type === 'PAN')?.extracted_data as
                        | { source?: string }
                        | undefined)?.source === 'DIGILOCKER'
                      ? t('kyc.hub.verifiedDigilocker')
                      : (kycDocuments.find((d) => d.type === 'PAN')?.extracted_data as
                            | { source?: string }
                            | undefined)?.source === 'MANUAL_UPLOAD'
                        ? t('kyc.identity.uploadedForReviewChip')
                        : t('kyc.hub.verifiedManual')
                    : identityDocFailed
                      ? t('kyc.common.retry')
                      : t('kyc.common.start')
                }
                tone={
                  identityCompleted
                    ? (kycDocuments.find((d) => d.type === 'PAN')?.extracted_data as
                        | { source?: string }
                        | undefined)?.source === 'MANUAL_UPLOAD'
                      ? 'warning'
                      : 'online'
                    : identityDocFailed
                      ? 'danger'
                      : 'info'
                }
              />
            }
            onPress={() => openDocumentStage('AADHAAR', null)}
          />
          <View style={styles.chipLine}>
            {(['PAN', 'AADHAAR', 'DL'] as const).map((type) => {
              const doc = kycDocuments.find((d) => d.type === type)!;
              const isStrictlyVerified =
                doc.status === 'VERIFIED' ||
                (doc.status === 'RE_SUBMITTED' && Boolean(doc.verified_at));
              const isPendingManual =
                doc.status === 'NEEDS_REVIEW' ||
                (doc.status === 'RE_SUBMITTED' && !doc.verified_at);
              return (
                <StatusChip
                  key={type}
                  label={identityChipLabel(type)}
                  tone={
                    isStrictlyVerified
                      ? 'online'
                      : isPendingManual
                        ? 'warning'
                        : doc.status === 'FAILED' || doc.status === 'EXPIRED'
                          ? 'danger'
                          : 'offline'
                  }
                />
              );
            })}
          </View>
        </Card>
      </View>

      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[
          typography.caption,
          { color: colors.textSecondary, fontWeight: '700', marginBottom: spacing.xs },
        ]}
      >
        {t('kyc.hub.stageBHeading')}
      </Text>
      <View style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        {(['VEHICLE', 'RC', 'PHOTOS'] as const).map((type) => {
          const doc = kycDocuments.find((d) => d.type === type)!;
          const lockedReason = getLockedDocReason(type, kycDocuments);
          const meta = getKycDocStatusMeta(doc.status);
          return (
            <Card key={type} style={{ opacity: lockedReason ? 0.78 : 1 }}>
              <ListRow
                title={`${stageBStepNums[type]}. ${stageBTitle(type)}`}
                subtitle={
                  lockedReason ??
                  doc.reject_reason ??
                  (doc.masked_number
                    ? t('kyc.hub.refPrefix', { ref: doc.masked_number })
                    : t('kyc.hub.tapToComplete'))
                }
                icon={lockedReason ? 'Lock' : type === 'PHOTOS' ? 'Camera' : 'Car'}
                iconTone={
                  lockedReason
                    ? 'primary'
                    : doc.status === 'VERIFIED'
                      ? 'online'
                      : doc.status === 'FAILED' || doc.status === 'EXPIRED'
                        ? 'danger'
                        : 'primary'
                }
                hideDivider
                right={
                  <StatusChip
                    label={lockedReason ? t('kyc.common.locked') : t(meta.labelKey)}
                    tone={lockedReason ? 'offline' : meta.tone}
                  />
                }
                onPress={() => openDocumentStage(type, lockedReason)}
              />
            </Card>
          );
        })}
      </View>

      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[
          typography.caption,
          { color: colors.textSecondary, fontWeight: '700', marginBottom: spacing.xs },
        ]}
      >
        {t('kyc.hub.stageCHeading')}
      </Text>
      <View style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        <Card>
          <ListRow
            title={t('onboarding.selfieTitle')}
            subtitle={
              kycDrafts.selfieLivenessReason ??
              (selfieVerified ? t('onboarding.livenessVerifiedChip') : t('onboarding.selfieWhyExplain'))
            }
            icon="Camera"
            iconTone={selfieVerified ? 'online' : kycDrafts.selfieLivenessReason ? 'danger' : 'primary'}
            hideDivider
            right={
              <StatusChip
                label={selfieVerified ? t('kyc.common.verified') : t('kyc.common.pending')}
                tone={selfieVerified ? 'online' : 'info'}
              />
            }
            onPress={() => navigation.navigate('Selfie')}
          />
        </Card>
        <Card>
          <ListRow
            title={t('onboarding.trainingTitle')}
            subtitle={
              trainingDone ? t('kyc.common.completed') : t('onboarding.trainingSubtitle')
            }
            icon="ShieldCheck"
            iconTone={trainingDone ? 'online' : 'primary'}
            hideDivider
            right={
              <StatusChip
                label={trainingDone ? t('kyc.common.completed') : t('kyc.common.pending')}
                tone={trainingDone ? 'online' : 'offline'}
              />
            }
            onPress={() => navigation.navigate('Training')}
          />
        </Card>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  chipLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
