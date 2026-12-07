import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  Icon,
  ListRow,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { getKycDocStatusMeta, KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { useTheme } from '../../hooks/useTheme';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY } from '../../theme';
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
      <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
        {KYC_STAGE_ORDER.map((type) => {
          const doc = kycDocuments.find((d) => d.type === type)!;
          const meta = getKycDocStatusMeta(doc.status);
          const subtitle =
            type === 'VEHICLE' && kycVehicle
              ? `${kycVehicle.type.toUpperCase()} • ${kycVehicle.reg_no} (${kycVehicle.ownership})`
              : doc.masked_number ?? doc.reject_reason ?? t('kyc.review.completedSub');

          return (
            <Card key={type}>
              <ListRow
                title={`${KYC_DOC_META[type].stepNumber}. ${KYC_DOC_META[type].title}`}
                subtitle={subtitle}
                icon={doc.status === 'VERIFIED' ? 'CheckCircle2' : 'AlertTriangle'}
                iconTone={doc.status === 'VERIFIED' ? 'online' : 'warning'}
                hideDivider
                right={
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <StatusChip label={t(meta.labelKey)} tone={meta.tone} />
                    <AppButton
                      label={t('kyc.common.edit')}
                      variant="ghost"
                      onPress={() => editRouteForDoc(type)}
                    />
                  </View>
                }
              />
            </Card>
          );
        })}
      </View>

      <Card tinted style={{ gap: spacing.sm }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={t('kyc.review.declarationText')}
          accessibilityState={{ checked: declared }}
          onPress={() => {
            setDeclared((v) => !v);
            setError(undefined);
          }}
          style={styles.declRow}
        >
          <View
            style={[
              styles.checkbox,
              {
                borderColor: declared ? colors.primary : colors.borderStrong,
                backgroundColor: declared ? colors.primary : colors.surface,
              },
            ]}
          >
            {declared ? <Icon name="Check" size={16} color={colors.onPrimary} /> : null}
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
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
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
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
