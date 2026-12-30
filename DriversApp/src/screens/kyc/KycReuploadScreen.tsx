import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Text, View } from 'react-native';

import { AppButton, Card, ListRow, ScreenContainer, StatusChip } from '../../components';
import { getKycDocStatusMeta, KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { KycDocumentType } from '../../types';
import { KYC_DOC_META, MAX_KYC_ATTEMPTS } from '../../utils/kycStateMachine';

type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'KycReupload'>;

export function KycReuploadScreen() {
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const kycAttempts = useAppStore((s) => s.kycAttempts);
  const resubmitAfterFixes = useAppStore((s) => s.resubmitAfterFixes);

  const [loading, setLoading] = useState(false);

  const reopenedDocs = kycDocuments.filter(
    (d) =>
      d.status === 'FAILED' ||
      d.status === 'EXPIRED' ||
      d.status === 'NEEDS_REVIEW' ||
      d.status === 'RE_SUBMITTED',
  );
  const stillFailing = reopenedDocs.some((d) => d.status === 'FAILED' || d.status === 'EXPIRED');

  const openFixFlow = (docType: KycDocumentType) => {
    switch (docType) {
      case 'PAN':
      case 'AADHAAR':
        navigation.navigate('AadhaarVerification', { isReupload: true, identityType: docType });
        break;
      case 'DL':
        navigation.navigate('DrivingLicenseVerification', { isReupload: true });
        break;
      case 'VEHICLE':
        navigation.navigate('VehicleDetails', { isReupload: true });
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
      case 'PHOTOS':
        navigation.navigate('VehicleInformation', { isReupload: true, photosOnly: true });
        break;
    }
  };

  const handleResubmit = async () => {
    setLoading(true);
    try {
      const res = await resubmitAfterFixes();
      if (res.overallStatus === 'AUTO_APPROVED') {
        navigation.reset({ index: 0, routes: [{ name: 'KycApproved' }] });
      } else {
        navigation.reset({ index: 0, routes: [{ name: 'KycStatus' }] });
      }
    } catch {
      Alert.alert('Unable to resubmit', 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      header={
        <KycStepperHeader
          title={t('kyc.status.reuploadTitle')}
          subtitle={t('kyc.status.reuploadSub')}
          onBack={() => navigation.goBack()}
        />
      }
      footer={
        <AppButton
          label={t('kyc.status.resubmitCta')}
          variant="primary"
          icon="ArrowRight"
          loading={loading}
          disabled={
            loading || stillFailing || !reopenedDocs.some((d) => d.status === 'RE_SUBMITTED')
          }
          onPress={() => void handleResubmit()}
        />
      }
    >
      <FadeUp>
        <Card tinted style={{ gap: spacing.xs, marginBottom: spacing.md }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.bodyStrong, { color: colors.textPrimary }]}
          >
            {t('kyc.status.reuploadInfoTitle')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary }]}
          >
            {t('kyc.status.reuploadInfoBody', { max: MAX_KYC_ATTEMPTS })}
          </Text>
        </Card>
      </FadeUp>

      <View style={{ gap: spacing.sm }}>
        {reopenedDocs.map((doc, index) => {
          const meta = getKycDocStatusMeta(doc.status);
          const docAttempts = kycAttempts.filter((a) => a.document_type === doc.type);
          const reachedMax = doc.attempt_count >= MAX_KYC_ATTEMPTS;

          return (
            <FadeUp key={doc.id} delay={150 + index * 90}>
              <Card style={{ gap: spacing.xs }}>
                <ListRow
                  title={KYC_DOC_META[doc.type].title}
                  subtitle={doc.reject_reason ?? t('kyc.review.completedSub')}
                  icon={doc.status === 'RE_SUBMITTED' ? 'CheckCircle2' : 'AlertTriangle'}
                  iconTone={doc.status === 'RE_SUBMITTED' ? 'accent' : 'danger'}
                  hideDivider
                  right={
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <StatusChip label={t(meta.labelKey)} tone={meta.tone} />
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                        style={[typography.caption, { color: colors.textMuted }]}
                      >
                        {t('kyc.status.attemptCount', {
                          current: Math.min(doc.attempt_count, MAX_KYC_ATTEMPTS),
                          max: MAX_KYC_ATTEMPTS,
                        })}
                      </Text>
                    </View>
                  }
                />

                {reachedMax ? (
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                    style={[typography.caption, { color: colors.warning, fontWeight: '700' }]}
                  >
                    {t('kyc.status.maxAttemptsNote')}
                  </Text>
                ) : null}

                {docAttempts.length > 0 ? (
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.caption, { color: colors.textMuted }]}
                  >
                    {docAttempts[0].result}
                    {docAttempts[0].reason ? ` (${docAttempts[0].reason})` : ''}
                  </Text>
                ) : null}

                <AppButton
                  label={
                    doc.status === 'RE_SUBMITTED'
                      ? t('kyc.status.editAgainCta')
                      : t('kyc.status.fixReverifyCta')
                  }
                  variant={doc.status === 'RE_SUBMITTED' ? 'secondary' : 'primary'}
                  onPress={() => void openFixFlow(doc.type)}
                />
              </Card>
            </FadeUp>
          );
        })}
      </View>
    </ScreenContainer>
  );
}
