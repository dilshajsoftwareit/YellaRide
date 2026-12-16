import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  Icon,
  IconBadge,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { getKycDocStatusMeta, KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { FadeUp, PopIn } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { KycDocumentType } from '../../types';
import { KYC_DOC_META, KYC_STAGE_ORDER } from '../../utils/kycStateMachine';

type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'KycReviewSubmit'>;

export function KycReviewSubmitScreen() {
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const kycVehicle = useAppStore((s) => s.kycVehicle);
  const submitKycApplication = useAppStore((s) => s.submitKycApplication);

  const [declared, setDeclared] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const editRouteForDoc = (type: KycDocumentType) => {
    switch (type) {
      case 'AADHAAR':
      case 'PAN':
      case 'DL':
        navigation.navigate('IdentityVerification');
        break;
      case 'VEHICLE':
        navigation.navigate('VehicleDetails');
        break;
      case 'RC':
        navigation.navigate('RcUpload');
        break;
      case 'PHOTOS':
        navigation.navigate('VehiclePhotos');
        break;
    }
  };

  const handleSubmit = async () => {
    if (!declared) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      setError(t('kyc.review.errDeclaration'));
      return;
    }
    setError(undefined);
    setLoading(true);
    try {
      const res = await submitKycApplication(true);
      if (res.overallStatus === 'AUTO_APPROVED') {
        navigation.reset({ index: 0, routes: [{ name: 'KycApproved' }] });
      } else {
        navigation.reset({ index: 0, routes: [{ name: 'KycStatus' }] });
      }
    } catch {
      setError(t('kyc.review.errSubmit'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      contentStyle={{ paddingBottom: spacing.xl }}
      header={
        <KycStepperHeader
          title={t('kyc.review.title')}
          subtitle={t('kyc.review.subtitle')}
          currentStep="REVIEW"
          onBack={() => navigation.goBack()}
        />
      }
      footer={
        <AppButton
          label={t('kyc.review.submitCta')}
          variant="primary"
          icon="CheckCircle2"
          loading={loading}
          disabled={!declared}
          onPress={() => void handleSubmit()}
        />
      }
    >
      <View style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        {KYC_STAGE_ORDER.map((type, index) => {
          const doc = kycDocuments.find((d) => d.type === type)!;
          const meta = getKycDocStatusMeta(doc.status);
          const subtitle =
            type === 'VEHICLE' && kycVehicle
              ? `${kycVehicle.type.toUpperCase()} • ${kycVehicle.reg_no} (${kycVehicle.ownership})`
              : doc.masked_number ?? doc.reject_reason ?? t('kyc.review.completedSub');

          return (
            <FadeUp key={type} delay={index * 80} distance={14}>
            <Card padding={12} style={styles.rowCard}>
              <View style={styles.rowContent}>
                <IconBadge
                  icon={doc.status === 'VERIFIED' ? 'CheckCircle2' : 'AlertTriangle'}
                  tone={doc.status === 'VERIFIED' ? 'online' : 'warning'}
                  size={36}
                />
                <View style={styles.rowMiddle}>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    numberOfLines={2}
                    style={[typography.bodyStrong, { color: colors.textPrimary }]}
                  >
                    {KYC_DOC_META[type].stepNumber}. {KYC_DOC_META[type].title}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    numberOfLines={1}
                    style={[typography.caption, { color: colors.textSecondary }]}
                  >
                    {subtitle}
                  </Text>
                </View>
                <View style={styles.rowRight}>
                  <StatusChip label={t(meta.labelKey)} tone={meta.tone} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t('kyc.common.edit')} ${KYC_DOC_META[type].title}`}
                    hitSlop={10}
                    onPress={() => editRouteForDoc(type)}
                    style={({ pressed }) => [
                      styles.editBtn,
                      { opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      numberOfLines={1}
                      style={[typography.caption, { color: colors.primary, fontWeight: '600' }]}
                    >
                      {t('kyc.common.edit')}
                    </Text>
                    <Icon name="ChevronRight" size={13} color={colors.primary} />
                  </Pressable>
                </View>
              </View>
            </Card>
            </FadeUp>
          );
        })}
      </View>

      <FadeUp delay={400}>
      <Card tinted style={{ gap: spacing.sm }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={t('kyc.review.declarationText')}
          accessibilityState={{ checked: declared }}
          onPress={() => {
            void Haptics.selectionAsync().catch(() => undefined);
            setDeclared((v) => !v);
            setError(undefined);
          }}
          style={styles.declRow}
        >
          <View
            style={[
              styles.checkbox,
              {
                borderColor: declared ? colors.primary : colors.inputBorder,
                backgroundColor: declared ? colors.primary : colors.inputFill,
              },
            ]}
          >
            {declared ? (
              <PopIn delay={0}>
                <Icon name="Check" size={16} color={colors.onPrimary} />
              </PopIn>
            ) : null}
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textPrimary, flex: 1 }]}
          >
            {t('kyc.review.declarationText')}
          </Text>
        </Pressable>

        {error ? (
          <Text
            accessibilityRole="alert"
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.danger }]}
          >
            {error}
          </Text>
        ) : null}
      </Card>
      </FadeUp>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowCard: {
    minHeight: 80,
    justifyContent: 'center',
  },
  rowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowMiddle: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 0,
    maxWidth: '45%',
  },
  editBtn: {
    minHeight: 28,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  declRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 1.5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});