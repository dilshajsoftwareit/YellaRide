import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { RcTallyTable } from '../../components/kyc/RcTallyTable';
import { useTheme } from '../../hooks/useTheme';
import { AccountStackParamList, OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { MAX_KYC_ATTEMPTS } from '../../utils/kycStateMachine';

type Nav = NativeStackNavigationProp<OnboardingStackParamList & AccountStackParamList, 'RcTally'>;
type Route = RouteProp<OnboardingStackParamList & AccountStackParamList, 'RcTally'>;

export function RcTallyScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const isReupload = route.params?.isReupload;
  const inAccountFlow = route.params?.inAccountFlow;

  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const rcDoc = useAppStore((s) => s.kycDocuments.find((d) => d.type === 'RC'));
  const rcTallyResult = useAppStore((s) => s.rcTallyResult);
  const kycVehicle = useAppStore((s) => s.kycVehicle);
  const runRcTally = useAppStore((s) => s.runRcTally);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const executeTally = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      await runRcTally(isReupload);
    } catch {
      setError(t('kyc.rc.failedTitle'));
    } finally {
      setLoading(false);
    }
  }, [isReupload, runRcTally, t]);

  useEffect(() => {
    let active = true;
    void runRcTally(isReupload)
      .catch(() => {
        if (!active) return;
        setError(t('kyc.rc.failedTitle'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isReupload, runRcTally, t]);

  const outcome = rcTallyResult?.outcome;
  const isAllMatch = outcome === 'ALL_MATCH';
  const isMinor = outcome === 'MINOR_MISMATCH';
  const isHardFail = outcome === 'HARD_FAIL';
  const needsManualReview = rcDoc?.status === 'NEEDS_REVIEW';

  return (
    <ScreenContainer
      header={
        <KycStepperHeader
          title={t('kyc.rc.tallyTitle')}
          subtitle={t('kyc.rc.tallySub')}
          currentStep="RC"
          onBack={() => navigation.goBack()}
        />
      }
      footer={
        loading ? null : error ? (
          <AppButton
            label={t('kyc.rc.retryVahanCta')}
            variant="primary"
            onPress={() => void executeTally()}
          />
        ) : isAllMatch || needsManualReview ? (
          <AppButton
            label={
              !inAccountFlow && isReupload
                ? t('kyc.identity.returnReupload')
                : t('kyc.rc.continuePhotosCta')
            }
            variant="primary"
            icon="ArrowRight"
            onPress={() => {
              if (!inAccountFlow && isReupload) {
                navigation.navigate('KycReupload');
              } else {
                navigation.navigate('VehiclePhotos', { isReupload, inAccountFlow });
              }
            }}
          />
        ) : isMinor ? (
          <View style={{ gap: spacing.xs }}>
            <AppButton
              label={t('kyc.rc.editDetailsCta')}
              variant="primary"
              icon="FileText"
              onPress={() =>
                navigation.navigate('VehicleDetails', {
                  isReupload,
                  fromRcTally: true,
                  inAccountFlow,
                })
              }
            />
            <AppButton
              label={t('kyc.rc.reuploadRcCta')}
              variant="secondary"
              icon="Upload"
              onPress={() => navigation.navigate('RcUpload', { isReupload, inAccountFlow })}
            />
          </View>
        ) : (
          <View style={{ gap: spacing.xs }}>
            <AppButton
              label={t('kyc.rc.changeVehicleCta')}
              variant="primary"
              icon="RefreshCw"
              onPress={() =>
                navigation.navigate('VehicleDetails', { isReupload, inAccountFlow })
              }
            />
            <AppButton
              label={t('kyc.rc.reuploadRcCta')}
              variant="secondary"
              onPress={() => navigation.navigate('RcUpload', { isReupload, inAccountFlow })}
            />
          </View>
        )
      }
    >
      {loading ? (
        <Card style={{ alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.md }}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.subtitle, { color: colors.textPrimary }]}
          >
            {t('kyc.rc.queryingTitle')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {t('kyc.rc.queryingBody')}
          </Text>
        </Card>
      ) : error ? (
        <Card style={{ alignItems: 'center', gap: spacing.sm }}>
          <IconBadge icon="WifiOff" tone="warning" size={54} />
          <Text
            accessibilityRole="alert"
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.danger, textAlign: 'center' }]}
          >
            {error}
          </Text>
        </Card>
      ) : rcTallyResult ? (
        <View style={{ gap: spacing.md }}>
          <Card hero style={{ alignItems: 'center', gap: spacing.xs }}>
            <IconBadge
              icon={isAllMatch ? 'BadgeCheck' : isMinor ? 'AlertTriangle' : 'XCircle'}
              tone={isAllMatch ? 'online' : isMinor ? 'warning' : 'danger'}
              size={54}
            />
            <StatusChip
              label={
                isAllMatch
                  ? t('kyc.rc.verifiedChip')
                  : isMinor
                    ? t('kyc.rc.minorChip')
                    : needsManualReview
                      ? t('kyc.rc.manualReviewChip')
                      : t('kyc.rc.failedChip')
              }
              tone={isAllMatch ? 'online' : isMinor ? 'warning' : 'danger'}
            />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
            >
              {isAllMatch
                ? t('kyc.rc.allMatchTitle')
                : isMinor
                  ? t('kyc.rc.minorTitle')
                  : t('kyc.rc.failedTitle')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              {rcTallyResult.summary_reason ?? t('kyc.rc.allMatchBody')}
            </Text>
          </Card>

          <Card tinted>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {t('kyc.rc.ownershipNote', { ownership: kycVehicle?.ownership ?? 'OWN' })}
            </Text>
          </Card>

          <RcTallyTable rows={rcTallyResult.rows} />

          {isHardFail ? (
            <Card tinted>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.danger }]}
              >
                {t('kyc.status.attemptCount', {
                  current: Math.min(rcDoc?.attempt_count ?? 1, MAX_KYC_ATTEMPTS),
                  max: MAX_KYC_ATTEMPTS,
                })}
              </Text>
            </Card>
          ) : null}
        </View>
      ) : null}
    </ScreenContainer>
  );
}
