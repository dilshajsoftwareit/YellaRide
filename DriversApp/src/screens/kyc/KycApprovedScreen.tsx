import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  ListRow,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { useTheme } from '../../hooks/useTheme';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'KycApproved'>;

export function KycApprovedScreen() {
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const driver = useAppStore((s) => s.driver);
  const kycVehicle = useAppStore((s) => s.kycVehicle);
  const activateApprovedDriver = useAppStore((s) => s.activateApprovedDriver);
  const [loading, setLoading] = useState(false);
  const trainingDone = Boolean(driver?.trainingCompleted);

  const handleContinue = async () => {
    setLoading(true);
    try {
      await activateApprovedDriver();
      if (!trainingDone) {
        navigation.navigate('Training');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      header={<KycStepperHeader title={t('kyc.approved.title')} currentStep="APPROVED" />}
      footer={
        <AppButton
          label={trainingDone ? t('kyc.approved.goHomeCta') : t('kyc.approved.startTrainingCta')}
          variant="online"
          icon={trainingDone ? 'Navigation' : 'ArrowRight'}
          loading={loading}
          onPress={() => void handleContinue()}
        />
      }
    >
      <Card
        hero
        animateIn
        style={{ alignItems: 'center', gap: spacing.md, marginBottom: spacing.md }}
      >
        <IconBadge icon="BadgeCheck" tone="online" size={68} />
        <StatusChip label={t('kyc.approved.badge')} tone="online" />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.display, { color: colors.textPrimary, textAlign: 'center' }]}
        >
          {t('kyc.approved.welcome', {
            name: driver?.name?.split(' ')[0] ?? t('common.appName'),
          })}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
        >
          {t('kyc.approved.body')}
        </Text>
      </Card>

      <Card style={{ gap: spacing.xs }}>
        <ListRow
          title={t('kyc.approved.accountStatusTitle')}
          subtitle={t('kyc.approved.accountStatusSub')}
          icon="ShieldCheck"
          iconTone="online"
        />
        <ListRow
          title={t('kyc.approved.verifiedVehicleTitle')}
          subtitle={
            kycVehicle
              ? `${kycVehicle.make} ${kycVehicle.model} • ${kycVehicle.reg_no} (${kycVehicle.ownership})`
              : driver?.vehicle?.registrationNumber ?? ''
          }
          icon="Car"
          iconTone="primary"
        />
        <ListRow
          title={t('kyc.approved.monitoringTitle')}
          subtitle={t('kyc.approved.monitoringSub')}
          icon="Bell"
          iconTone="primary"
          hideDivider
        />
      </Card>
    </ScreenContainer>
  );
}
