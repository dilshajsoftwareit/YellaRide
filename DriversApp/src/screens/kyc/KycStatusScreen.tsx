import { useUiText } from '../../i18n/useUiText';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  ListRow,
  ScreenContainer,
  StatusChip,
  StepTimeline,
} from '../../components';
import { TimelineStep } from '../../components/StepTimeline';
import { getKycOverallStatusMeta, KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { FadeUp, PopIn, PulseRing } from '../../components/ScreenMotion';import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { OnboardingStackParamList } from '../../navigation/types';
import { isMockKycProvider } from '../../services/kyc';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatIstDateTime } from '../../utils/istDate';
import { KYC_DOC_META } from '../../utils/kycStateMachine';

type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'KycStatus'>;

export function KycStatusScreen() {
  const ui = useUiText();
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const kycProfile = useAppStore((s) => s.kycProfile);
  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const kycVehicle = useAppStore((s) => s.kycVehicle);
  const demoApproveKyc = useAppStore((s) => s.demoApproveKyc);
  const logout = useAppStore((s) => s.logout);
  const showToast = useAppStore((s) => s.showToast);
  const isMock = isMockKycProvider();

  const status = kycProfile.overall_status;
  const isApproved = status === 'APPROVED' || status === 'AUTO_APPROVED';
  const isRejected = status === 'REJECTED';
  const meta = getKycOverallStatusMeta(status);

  const handleDemoApprove = async () => {
    await demoApproveKyc();
    showToast('Demo KYC approved!', 'success');
    navigation.navigate('KycApproved');
  };

  const failedDocs = kycDocuments.filter(
    (d) => d.status === 'FAILED' || d.status === 'EXPIRED' || d.status === 'NEEDS_REVIEW',
  );
  const dlDoc = kycDocuments.find((d) => d.type === 'DL');

  const steps: TimelineStep[] = [
    {
      label: t('kyc.status.submittedLabel'),
      detail: kycProfile.submitted_at
        ? t('kyc.status.submittedAt', { time: formatIstDateTime(kycProfile.submitted_at) })
        : t('kyc.status.appReceived'),
      state: 'done',
    },
    {
      label: t('kyc.status.reviewingLabel'),
      detail: isRejected
        ? kycProfile.rejection_summary ?? t('kyc.status.rejectedAction')
        : isApproved
          ? t('kyc.status.reviewingAuto')
          : kycProfile.rejection_summary ?? t('kyc.status.reviewingQueue'),
      state: isApproved ? 'done' : isRejected ? 'danger' : 'active',
    },
    {
      label: isRejected ? t('kyc.status.rejectedStep') : t('kyc.status.approvedStep'),
      detail: isApproved ? t('kyc.status.checksPassed') : undefined,
      state: isApproved ? 'done' : isRejected ? 'danger' : 'pending',
    },
  ];

  return (
    <ScreenContainer
      header={
        <KycStepperHeader
          title={t('kyc.status.title')}
          onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
          currentStep="STATUS"
          right={<AppButton label={t('kyc.common.logout')} variant="ghost" onPress={() => void logout()} />}
        />
      }
      footer={
        <View style={{ gap: spacing.xs }}>
          {isApproved ? (
            <AppButton
              label={t('kyc.status.continueActivateCta')}
              variant="primary"
              icon="ArrowRight"
              onPress={() => navigation.navigate('KycApproved')}
            />
          ) : isRejected ? (
            <AppButton
              label={t('kyc.status.fixResubmitCta')}
              variant="primary"
              icon="Upload"
              onPress={() => navigation.navigate('KycReupload')}
            />
          ) : (
            <AppButton
              label={t('kyc.status.backHubCta')}
              variant="secondary"
              onPress={() => navigation.navigate('KycHub')}
            />
          )}
          {!isApproved &&
          isMock &&
          process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
          isDemoMode() ? (
            <AppButton
              label={ui("Demo: Approve KYC")}
              variant="secondary"
              icon="BadgeCheck"
              onPress={() => void handleDemoApprove()}
            />
          ) : null}
        </View>
      }
    >
      <Card
        hero
        animateIn
        style={{ alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md }}
      >
        <View style={{ width: 60, height: 60 }}>
          <PulseRing
            size={60}
            color={isApproved ? colors.online : isRejected ? colors.danger : colors.warning}
          />
          <PopIn>
            <IconBadge
              icon={isApproved ? 'BadgeCheck' : isRejected ? 'AlertTriangle' : 'Clock'}
              tone={isApproved ? 'online' : isRejected ? 'danger' : 'warning'}
              size={60}
            />
          </PopIn>
        </View>
        <StatusChip label={t(meta.labelKey)} tone={meta.tone} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
        >
          {isApproved
            ? t('kyc.status.approvedHeadline')
            : isRejected
              ? t('kyc.status.rejectedHeadline')
              : t('kyc.status.reviewHeadline')}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
        >
          {isApproved
            ? t('kyc.status.approvedBody')
            : isRejected
              ? kycProfile.rejection_summary ?? t('kyc.status.rejectedBody')
              : t('kyc.status.reviewBody')}
        </Text>
      </Card>

      <FadeUp delay={250}>
        <Card style={{ marginBottom: spacing.md }}>
          <StepTimeline steps={steps} />
        </Card>
      </FadeUp>

      {isRejected && failedDocs.length > 0 ? (
        <Card style={{ gap: spacing.xs, marginBottom: spacing.md }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.subtitle, { color: colors.danger }]}
          >
            {t('kyc.status.flaggedDocsTitle', { count: failedDocs.length })}
          </Text>
          {failedDocs.map((doc) => (
            <ListRow
              key={doc.id}
              title={KYC_DOC_META[doc.type].title}
              subtitle={doc.reject_reason ?? t('kyc.common.rejected')}
              icon="AlertTriangle"
              iconTone="danger"
              hideDivider
            />
          ))}
        </Card>
      ) : null}

      {isApproved ? (
        <Card style={{ gap: spacing.xs }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.subtitle, { color: colors.textPrimary }]}
          >
            {t('kyc.status.expiryTitle')}
          </Text>
          {dlDoc?.expiry_date ? (
            <ListRow
              title={t('kyc.identity.dlTitle')}
              subtitle={t('kyc.status.expiresOn', { date: dlDoc.expiry_date })}
              icon="Calendar"
            />
          ) : null}
          {kycVehicle?.fitness_exp ? (
            <ListRow
              title={ui("Fitness")}
              subtitle={t('kyc.status.expiresOn', { date: kycVehicle.fitness_exp })}
              icon="Calendar"
            />
          ) : null}
          {kycVehicle?.insurance_exp ? (
            <ListRow
              title={ui("Insurance")}
              subtitle={t('kyc.status.expiresOn', { date: kycVehicle.insurance_exp })}
              icon="Calendar"
            />
          ) : null}
          {kycVehicle?.permit_exp ? (
            <ListRow
              title={ui("Permit")}
              subtitle={t('kyc.status.expiresOn', { date: kycVehicle.permit_exp })}
              icon="Calendar"
            />
          ) : null}
          {kycVehicle?.puc_exp ? (
            <ListRow
              title="PUC"
              subtitle={t('kyc.status.expiresOn', { date: kycVehicle.puc_exp })}
              icon="Calendar"
              hideDivider
            />
          ) : null}
        </Card>
      ) : null}
    </ScreenContainer>
  );
}