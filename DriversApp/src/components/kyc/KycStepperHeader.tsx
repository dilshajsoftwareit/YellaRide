import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { ProgressBar, ScreenHeader } from '../index';
import { StatusTone } from '../StatusChip';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { KycDocumentStatus, KycDocumentType, KycOverallStatus } from '../../types';

export function getKycDocStatusMeta(status: KycDocumentStatus): {
  labelKey: string;
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'VERIFIED':
      return { labelKey: 'kyc.common.verified', label: 'Verified', tone: 'online' };
    case 'IN_PROGRESS':
      return { labelKey: 'kyc.common.inProgress', label: 'In Progress', tone: 'info' };
    case 'FAILED':
      return { labelKey: 'kyc.common.failed', label: 'Failed', tone: 'danger' };
    case 'NEEDS_REVIEW':
      return { labelKey: 'kyc.common.needsReview', label: 'Needs Review', tone: 'warning' };
    case 'RE_SUBMITTED':
      return { labelKey: 'kyc.common.resubmitted', label: 'Re-submitted', tone: 'accent' };
    case 'EXPIRED':
      return { labelKey: 'kyc.common.expired', label: 'Expired', tone: 'danger' };
    default:
      return { labelKey: 'kyc.common.notStarted', label: 'Not Started', tone: 'offline' };
  }
}

export function getKycOverallStatusMeta(status: KycOverallStatus): {
  labelKey: string;
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'AUTO_APPROVED':
      return { labelKey: 'kyc.common.autoApproved', label: 'Auto Approved', tone: 'online' };
    case 'APPROVED':
      return { labelKey: 'kyc.common.approved', label: 'Approved', tone: 'online' };
    case 'UNDER_REVIEW':
      return { labelKey: 'kyc.common.underReview', label: 'Under Review', tone: 'warning' };
    case 'SUBMITTED':
      return { labelKey: 'kyc.common.submitted', label: 'Submitted', tone: 'info' };
    case 'REJECTED':
      return { labelKey: 'kyc.common.rejected', label: 'Rejected', tone: 'danger' };
    default:
      return { labelKey: 'kyc.common.incomplete', label: 'Incomplete', tone: 'offline' };
  }
}

interface KycStepperHeaderProps {
  title: string;
  subtitle?: string;
  currentStep?: KycDocumentType | 'IDENTITY' | 'REVIEW' | 'STATUS' | 'APPROVED';
  onBack?: () => void;
  right?: React.ReactNode;
}

const VISIBLE_STEPS = ['IDENTITY', 'VEHICLE', 'RC', 'PHOTOS'] as const;

export function KycStepperHeader({
  title,
  subtitle,
  currentStep,
  onBack,
  right,
}: KycStepperHeaderProps) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const normalizedStep: (typeof VISIBLE_STEPS)[number] | 'REVIEW' | 'STATUS' | 'APPROVED' | undefined =
    currentStep === 'AADHAAR' || currentStep === 'PAN' || currentStep === 'DL'
      ? 'IDENTITY'
      : currentStep;

  const stepIndex =
    normalizedStep === 'REVIEW' || normalizedStep === 'STATUS' || normalizedStep === 'APPROVED'
      ? VISIBLE_STEPS.length
      : normalizedStep
        ? VISIBLE_STEPS.indexOf(normalizedStep) + 1
        : 0;

  const stageLabel =
    normalizedStep === 'IDENTITY'
      ? t('kyc.common.stageALabel', { total: VISIBLE_STEPS.length })
      : normalizedStep && normalizedStep !== 'REVIEW' && normalizedStep !== 'STATUS' && normalizedStep !== 'APPROVED'
        ? t('kyc.common.stageBLabel', { step: stepIndex, total: VISIBLE_STEPS.length })
        : normalizedStep === 'REVIEW'
          ? t('kyc.common.finalReviewLabel')
          : undefined;

  return (
    <View>
      <ScreenHeader title={title} subtitle={subtitle} onBack={onBack} right={right} />
      {stepIndex > 0 ? (
        <View style={[styles.stepperWrap, { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs }]}>
          <View style={styles.stepperMeta}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
            >
              {stageLabel}
            </Text>
            <View style={styles.dots}>
              {VISIBLE_STEPS.map((docType, idx) => {
                const active = idx + 1 === stepIndex;
                const passed = idx + 1 < stepIndex;
                return (
                  <View
                    key={docType}
                    style={[
                      styles.dot,
                      {
                        backgroundColor: active
                          ? colors.primary
                          : passed
                            ? colors.online
                            : colors.borderStrong,
                        width: active ? 18 : 7,
                      },
                    ]}
                  />
                );
              })}
            </View>
          </View>
          <ProgressBar progress={stepIndex / VISIBLE_STEPS.length} height={5} tone="primary" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stepperWrap: {
    gap: 5,
  },
  stepperMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
});
