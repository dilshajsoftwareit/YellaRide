import { ProgressRing } from '../../components/guided/ProgressVisuals';
import { FadeUp, PulseRing } from '../../components/ScreenMotion';import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  ListRow,
  ProgressBar,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { KycStepperHeader } from '../../components/kyc/KycStepperHeader';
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
  const stageBTitle = (type: 'VEHICLE' | 'RC' | 'PHOTOS') =>
    type === 'VEHICLE'
      ? t('kyc.vehicle.title')
      : type === 'RC'
        ? t('kyc.rc.uploadTitle')
        : t('kyc.photos.title');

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
          <ProgressRing completed={completedCount} total={totalCount} />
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

      <View style={{ gap: 16 }}>
        {(['AADHAAR', 'VEHICLE', 'RC', 'PHOTOS'] as const).map((type, index) => {
          const doc = kycDocuments.find((d) => d.type === type);
          const done =
            type === 'AADHAAR'
              ? identityCompleted
              : Boolean(doc && isDocCompletedForProgression(doc.status));
          const locked = type === 'AADHAAR' ? null : getLockedDocReason(type, kycDocuments);
          const title = [
            'Identity',
            'Vehicle details',
            'Registration certificate',
            'Live vehicle photos',
          ][index];
          const review = doc?.status === 'NEEDS_REVIEW';
          const failed = doc?.status === 'FAILED' || doc?.status === 'EXPIRED';
          const current = !locked && !done;
          return (
            <FadeUp key={type} delay={150 + index * 90} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ width: 32, alignItems: 'center' }}>
                {current ? <PulseRing size={32} color={colors.primary} /> : null}
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: done ? colors.onlineSoft : colors.primarySoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{ color: done ? colors.online : colors.textPrimary, fontWeight: '600' }}
                  >
                    {done ? '✓' : index + 1}
                  </Text>
                </View>
                {index < 3 ? (
                  <View
                    style={{
                      width: 2,
                      flex: 1,
                      backgroundColor: colors.borderStrong,
                      marginTop: 8,
                    }}
                  />
                ) : null}
              </View>
              <Card
                style={{
                  flex: 1,
                  gap: 8,
                  borderColor: done && !review ? colors.online : colors.border,
                }}
              >
                <Text style={[typography.title, { color: colors.textPrimary }]}>{title}</Text>
                <StatusChip
                  icon={
                    locked ? 'Lock' : done ? 'CheckCircle2' : failed ? 'AlertTriangle' : 'Clock'
                  }
                  label={
                    locked
                      ? 'Locked'
                      : review
                        ? 'In review'
                        : done
                          ? 'Complete'
                          : failed
                            ? 'Rejected — update required'
                            : 'Pending'
                  }
                  tone={failed ? 'danger' : review ? 'warning' : done ? 'online' : 'info'}
                />
                {current ? (
                  <>
                    <Text style={[typography.body, { color: colors.textSecondary }]}>
                      {doc?.reject_reason ||
                        [
                          'Aadhaar, PAN and driving licence. About 5 min.',
                          'Your vehicle and ownership. About 2 min.',
                          'Enter details and compare records. About 3 min.',
                          'Capture four angles. About 2 min.',
                        ][index]}
                    </Text>
                  </>
                ) : null}
              </Card>
            </FadeUp>
          );
        })}
        {readyToSubmit ? (
          <Card>
            <ListRow
              title="Selfie & training"
              subtitle="Finish your driver readiness checks"
              icon="ShieldCheck"
              onPress={() => navigation.navigate(selfieVerified ? 'Training' : 'Selfie')}
            />
          </Card>
        ) : null}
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