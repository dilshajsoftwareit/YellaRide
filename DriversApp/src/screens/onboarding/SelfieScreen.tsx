import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, View } from 'react-native';

import { AppButton, Card, Icon, ScreenContainer, ScreenHeader, StatusChip } from '../../components';
import { FadeUp, PopIn, PulseRing } from '../../components/ScreenMotion';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Selfie'>;

export function SelfieScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const driver = useAppStore((s) => s.driver);
  const kycDrafts = useAppStore((s) => s.kycDrafts);
  const verifySelfieLiveness = useAppStore((s) => s.verifySelfieLiveness);

  const [selfieUri, setSelfieUri] = useState<string | null>(driver?.avatarUri ?? null);
  const [livenessError, setLivenessError] = useState<{ reason: string; nextStep?: string } | null>(
    null,
  );
  const [loading, setLoading] = useState(false);

  const takeSelfie = async () => {
    setLivenessError(null);
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        if (isDemoMode()) {
          setSelfieUri('sample://selfie.jpg');
        } else {
          setLivenessError({
            reason: t('onboarding.selfieCameraDenied'),
            nextStep: t('onboarding.selfieCameraNextStep'),
          });
        }
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        cameraType: ImagePicker.CameraType.front,
        allowsEditing: true,
        quality: 0.8,
      });
      if (!res.canceled && res.assets[0]) {
        setSelfieUri(res.assets[0].uri);
      }
    } catch {
      if (isDemoMode()) {
        setSelfieUri('sample://selfie.jpg');
      } else {
        setLivenessError({
          reason: t('onboarding.selfieCaptureError'),
          nextStep: t('onboarding.selfieRetakeStep'),
        });
      }
    }
  };

  const handleVerifyAndContinue = async (simulateFailure = false) => {
    if (!selfieUri) return;
    setLoading(true);
    setLivenessError(null);
    try {
      const res = await verifySelfieLiveness({ selfieUri, simulateFailure });
      if (!res.verified) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
        setLivenessError({
          reason: res.failureReason ?? t('onboarding.livenessFailedDefault'),
          nextStep: res.nextStep ?? t('onboarding.selfieRetakeStep'),
        });
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      if (driver?.trainingCompleted) {
        navigation.navigate('KycReviewSubmit');
      } else {
        navigation.navigate('Training');
      }
    } finally {
      setLoading(false);
    }
  };

  const alreadyPassed = Boolean(kycDrafts.selfieLivenessVerified && selfieUri && !livenessError);

  return (
    <ScreenContainer
      header={
        <ScreenHeader title={t('onboarding.selfieTitle')} onBack={() => navigation.goBack()} />
      }
      footer={
        selfieUri ? (
          <View style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <AppButton
                label={t('onboarding.retake')}
                variant="secondary"
                onPress={() => {
                  setSelfieUri(null);
                  setLivenessError(null);
                }}
                style={{ flex: 1 }}
              />
              <AppButton
                label={t('common.continue')}
                variant="primary"
                loading={loading}
                onPress={() => void handleVerifyAndContinue(false)}
                style={{ flex: 1 }}
              />
            </View>
            {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
              <AppButton
                label="Demo: Simulate liveness failure"
                variant="ghost"
                onPress={() => void handleVerifyAndContinue(true)}
              />
            ) : null}
          </View>
        ) : (
          <View style={{ gap: spacing.xs }}>
            <AppButton
              label={t('onboarding.takePhoto')}
              variant="primary"
              icon="Camera"
              onPress={() => void takeSelfie()}
            />
            {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
              <AppButton
                label="Demo: Use sample selfie"
                variant="secondary"
                onPress={() => {
                  setLivenessError(null);
                  setSelfieUri('sample://selfie.jpg');
                }}
              />
            ) : null}
          </View>
        )
      }
    >
      <FadeUp>
      <Card tinted style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        <StatusChip
          label={
            alreadyPassed
              ? t('onboarding.livenessVerifiedChip')
              : livenessError
                ? t('kyc.common.failed')
                : t('onboarding.livenessPromptChip')
          }
          tone={alreadyPassed ? 'online' : livenessError ? 'danger' : 'info'}
          icon={alreadyPassed ? 'BadgeCheck' : 'ShieldCheck'}
        />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textSecondary }]}
        >
          {t('onboarding.selfieSubtitle')}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.textMuted }]}
        >
          {t('onboarding.selfieWhyExplain')}
        </Text>
      </Card>
      </FadeUp>

      {livenessError ? (
        <FadeUp distance={10}>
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
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.bodyStrong, { color: colors.danger }]}
          >
            {livenessError.reason}
          </Text>
          {livenessError.nextStep ? (
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {livenessError.nextStep}
            </Text>
          ) : null}
        </Card>
        </FadeUp>
      ) : null}

      <FadeUp delay={200}>
      <Card hero style={{ alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.md }}>
        <View style={styles.circleWrap}>
          {!selfieUri ? <PulseRing size={170} color={colors.primary} /> : null}
          <PopIn key={selfieUri ?? 'none'} delay={0}>
        <View
          style={[
            styles.circle,
            {
              borderColor: livenessError
                ? colors.danger
                : selfieUri
                  ? colors.online
                  : colors.primary,
              backgroundColor: colors.surfaceTinted,
            },
          ]}
        >
          {selfieUri && !selfieUri.startsWith('sample://') ? (
            <Image source={{ uri: selfieUri }} style={styles.img} />
          ) : (
            <Icon
              name={selfieUri ? 'UserCheck' : 'User'}
              size={56}
              color={livenessError ? colors.danger : selfieUri ? colors.online : colors.primary}
            />
          )}
        </View>
          </PopIn>
        </View>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.bodyStrong, { color: colors.textPrimary, textAlign: 'center' }]}
        >
          {selfieUri ? t('onboarding.selfieCaptured') : t('onboarding.selfieTitle')}
        </Text>
      </Card>
      </FadeUp>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  circleWrap: { width: 170, height: 170 },
  circle: {
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  img: {
    width: 170,
    height: 170,
  },
});