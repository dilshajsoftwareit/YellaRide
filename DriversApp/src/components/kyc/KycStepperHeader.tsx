import React from 'react';
import { useTranslation } from 'react-i18next';

import { StepHeader } from '../guided/StepWizard';
import { StatusTone } from '../StatusChip';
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
  currentStep?: KycDocumentType | 'IDENTITY' | 'PERSONAL' | 'LICENSE' | 'VEHICLE' | 'REVIEW' | 'STATUS' | 'APPROVED';
  onBack?: () => void;
  right?: React.ReactNode;
}

const VISIBLE_STEPS = ['PERSONAL', 'AADHAAR', 'LICENSE', 'VEHICLE'] as const;

export function KycStepperHeader({
  title,
  subtitle,
  currentStep,
  onBack,
  right,
}: KycStepperHeaderProps) {
  const { t } = useTranslation();

  const normalizedStep:
    (typeof VISIBLE_STEPS)[number] | 'REVIEW' | 'STATUS' | 'APPROVED' | undefined =
    currentStep === 'IDENTITY' || currentStep === 'AADHAAR'
      ? 'AADHAAR'
      : currentStep === 'PAN' || currentStep === 'DL'
        ? 'LICENSE'
        : currentStep === 'RC' || currentStep === 'PHOTOS' || currentStep === 'FITNESS' || currentStep === 'INSURANCE' || currentStep === 'PUC' || currentStep === 'PERMIT'
          ? 'VEHICLE'
      : currentStep;

  const isPostSteps =
    normalizedStep === 'REVIEW' || normalizedStep === 'STATUS' || normalizedStep === 'APPROVED';

  const stepIndex = isPostSteps
    ? VISIBLE_STEPS.length
    : normalizedStep
      ? VISIBLE_STEPS.indexOf(normalizedStep) + 1
      : 0;

  const stepCaption =
    stepIndex > 0
      ? normalizedStep === 'REVIEW'
        ? `${t('auth.stepOf', { step: VISIBLE_STEPS.length, total: VISIBLE_STEPS.length })} · ${t('kyc.common.finalReviewLabel')}`
        : t('auth.stepOf', { step: stepIndex, total: VISIBLE_STEPS.length })
      : undefined;

  return (
    <StepHeader
      title={title}
      subtitle={subtitle}
      step={isPostSteps ? VISIBLE_STEPS.length + 1 : stepIndex}
      total={VISIBLE_STEPS.length}
      showStepper={stepIndex > 0 && normalizedStep !== 'STATUS'}
      stepCaption={stepCaption}
      onBack={onBack}
      right={right}
    />
  );
}
