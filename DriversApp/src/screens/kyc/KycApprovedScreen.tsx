import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AppButton, Card, Icon, ListRow, ScreenContainer } from '../../components';
import { KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { Confetti, FadeUp, PopIn, PulseRing } from '../../components/ScreenMotion';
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
  const overallStatus = useAppStore((s) => s.kycProfile.overall_status);
  const activateApprovedDriver = useAppStore((s) => s.activateApprovedDriver);
  const showToast = useAppStore((s) => s.showToast);
  const [loading, setLoading] = useState(false);
  const trainingDone = Boolean(driver?.trainingCompleted);

  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  }, []);

  const handleContinue = async () => {
    if (driver?.kycStatus !== 'APPROVED' && overallStatus !== 'APPROVED' && overallStatus !== 'AUTO_APPROVED') {
      showToast('Complete KYC verification first.', 'warning');
      navigation.navigate('KycHub');
      return;
    }
    setLoading(true);
    try {
      await activateApprovedDriver();
      if (!trainingDone) {
        navigation.navigate('Training');
      }
    } catch {
      showToast(t('system.genericErrorBody'), 'warning');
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
          variant="primary"
          icon={trainingDone ? 'Navigation' : 'ArrowRight'}
          loading={loading}
          onPress={() => void handleContinue()}
        />
      }
    >
      <View style={{ alignItems: 'center', gap: 16, paddingVertical: 24 }}>
        <Confetti />
        <View style={{ width: 124, height: 124, alignItems: 'center', justifyContent: 'center' }}>
          <PulseRing size={124} color={colors.goldOnInk} />
          <PopIn>
        <View
          style={{
            width: 124,
            height: 124,
            borderRadius: 62,
            borderWidth: 4,
            borderColor: colors.goldOnInk,
            backgroundColor: colors.inkMid,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <Icon name="BadgeCheck" size={40} color={colors.goldOnInk} />
          <Text
            style={[
              typography.caption,
              { color: colors.onInk, fontWeight: '600', textAlign: 'center' },
            ]}
          >
            {t('kyc.approved.badge')}
          </Text>
        </View>
          </PopIn>
        </View>
        <FadeUp delay={350} style={{ alignItems: 'center', gap: 16 }}>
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
        </FadeUp>
      </View>

      <FadeUp delay={600}>
      <Card tinted style={{ gap: spacing.xs }}>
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
              : (driver?.vehicle?.registrationNumber ?? '')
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
      </FadeUp>
    </ScreenContainer>
  );
}