import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  Icon,
  IconBadge,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { InAppCameraModal } from '../../components/kyc/InAppCameraModal';
import { KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { useTheme } from '../../hooks/useTheme';
import { AccountStackParamList, OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { VehiclePhotoAngle } from '../../types';

type Nav = NativeStackNavigationProp<
  OnboardingStackParamList & AccountStackParamList,
  'VehiclePhotos'
>;
type Route = RouteProp<OnboardingStackParamList & AccountStackParamList, 'VehiclePhotos'>;

export function VehiclePhotosScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const isReupload = route.params?.isReupload;
  const inAccountFlow = route.params?.inAccountFlow;

  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const kycVehicle = useAppStore((s) => s.kycVehicle);
  const rcOcrResult = useAppStore((s) => s.rcOcrResult);
  const vehiclePhotos = useAppStore((s) => s.vehiclePhotos);
  const photosDoc = useAppStore((s) => s.kycDocuments.find((d) => d.type === 'PHOTOS'));
  const captureAndVerifyVehiclePhoto = useAppStore((s) => s.captureAndVerifyVehiclePhoto);
  const clearVehiclePhotos = useAppStore((s) => s.clearVehiclePhotos);
  const activateApprovedDriver = useAppStore((s) => s.activateApprovedDriver);
  const showToast = useAppStore((s) => s.showToast);

  const [activeAngle, setActiveAngle] = useState<VehiclePhotoAngle | null>(null);
  const [loadingAngle, setLoadingAngle] = useState<VehiclePhotoAngle | null>(null);
  const didClearStaleRef = useRef(false);

  const angles: { angle: VehiclePhotoAngle; label: string; guide: string }[] = [
    { angle: 'front', label: t('kyc.photos.frontLabel'), guide: t('kyc.photos.frontGuide') },
    { angle: 'back', label: t('kyc.photos.backLabel'), guide: t('kyc.photos.backGuide') },
    { angle: 'left', label: t('kyc.photos.leftLabel'), guide: t('kyc.photos.leftGuide') },
    { angle: 'right', label: t('kyc.photos.rightLabel'), guide: t('kyc.photos.rightGuide') },
  ];

  const expectedPlate = rcOcrResult?.reg_no ?? kycVehicle?.reg_no ?? 'TS09EF4821';
  const verifiedCount = angles.filter((a) =>
    vehiclePhotos.some((p) => p.angle === a.angle && p.verified),
  ).length;
  const allVerified = verifiedCount === angles.length;
  const needsManualReview = photosDoc?.status === 'NEEDS_REVIEW';

  useEffect(() => {
    if (didClearStaleRef.current) return;
    didClearStaleRef.current = true;
    // Clear stale pre-approved photos when re-verifying a flagged/expired PHOTOS document.
    if (isReupload && photosDoc?.status !== 'VERIFIED' && allVerified) {
      clearVehiclePhotos();
    }
  }, [allVerified, clearVehiclePhotos, isReupload, photosDoc?.status]);

  const handleCaptured = async (uri: string) => {
    const angle = activeAngle;
    setActiveAngle(null);
    if (!angle) return;
    setLoadingAngle(angle);
    try {
      await captureAndVerifyVehiclePhoto({ angle, photoUri: uri });
    } finally {
      setLoadingAngle(null);
    }
  };

  return (
    <ScreenContainer
      header={
        <KycStepperHeader
          title={t('kyc.photos.title')}
          subtitle={t('kyc.photos.subtitle')}
          currentStep="PHOTOS"
          onBack={() => navigation.goBack()}
        />
      }
      footer={
        <AppButton
          label={
            inAccountFlow
              ? t('kyc.photos.completeAccountCta')
              : isReupload
                ? t('kyc.identity.returnReupload')
                : t('kyc.photos.continueSelfieCta')
          }
          variant="primary"
          icon="ArrowRight"
          disabled={!allVerified && !needsManualReview}
          onPress={async () => {
            if (inAccountFlow) {
              await activateApprovedDriver();
              showToast(t('kyc.photos.reverifySuccessToast'), 'success');
              navigation.reset({ index: 0, routes: [{ name: 'Account' }] });
            } else if (isReupload) {
              navigation.navigate('KycReupload');
            } else {
              navigation.navigate('Selfie');
            }
          }}
        />
      }
    >
      <Card tinted style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        <View style={styles.rowBetween}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.bodyStrong, { color: colors.textPrimary }]}
          >
            {t('kyc.photos.expectedPlate', { plate: expectedPlate })}
          </Text>
          <StatusChip
            label={t('kyc.photos.verifiedCount', { count: verifiedCount })}
            tone={allVerified ? 'online' : 'info'}
          />
        </View>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.caption, { color: colors.textSecondary }]}
        >
          {t('kyc.photos.instructions', { plate: expectedPlate })}
        </Text>
      </Card>

      <View style={{ gap: spacing.sm }}>
        {angles.map((item) => {
          const entry = vehiclePhotos.find((p) => p.angle === item.angle);
          const isChecking = loadingAngle === item.angle;
          const passed = Boolean(entry?.verified);
          const failed = Boolean(entry && !entry.verified);

          return (
            <Card key={item.angle} style={{ gap: spacing.xs }}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 }}>
                  <IconBadge
                    icon={passed ? 'CheckCircle2' : failed ? 'AlertTriangle' : 'Camera'}
                    tone={passed ? 'online' : failed ? 'danger' : 'primary'}
                    size={40}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      style={[typography.bodyStrong, { color: colors.textPrimary }]}
                    >
                      {item.label}
                    </Text>
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                      style={[
                        typography.caption,
                        { color: failed ? colors.danger : colors.textSecondary },
                      ]}
                    >
                      {passed
                        ? t('kyc.photos.plateOcrSub', {
                            plate: entry?.plate_detected,
                            type: entry?.vehicle_type_detected.toUpperCase(),
                          })
                        : failed
                          ? entry?.failure_reason
                          : item.guide}
                    </Text>
                  </View>
                </View>
                <StatusChip
                  label={
                    isChecking
                      ? t('kyc.common.checking')
                      : passed
                        ? t('kyc.common.verified')
                        : failed
                          ? t('kyc.common.failed')
                          : t('kyc.common.pending')
                  }
                  tone={passed ? 'online' : failed ? 'danger' : 'offline'}
                />
              </View>

              <View style={styles.actionRow}>
                <AppButton
                  label={entry ? t('kyc.photos.retakeLive') : t('kyc.photos.captureLive')}
                  variant={passed ? 'secondary' : 'primary'}
                  icon="Camera"
                  loading={isChecking}
                  style={{ flex: 1 }}
                  onPress={() => setActiveAngle(item.angle)}
                />
                {entry ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('kyc.identity.removeUploadedDoc', { doc: item.label })}
                    onPress={() => clearVehiclePhotos(item.angle)}
                    style={[
                      styles.clearBtn,
                      {
                        borderColor: `${colors.danger}44`,
                        backgroundColor: `${colors.danger}12`,
                        borderRadius: radii.md,
                      },
                    ]}
                  >
                    <Icon name="Trash2" size={16} color={colors.danger} />
                  </Pressable>
                ) : null}
              </View>
            </Card>
          );
        })}
      </View>

      <InAppCameraModal
        visible={activeAngle !== null}
        title={
          (activeAngle && angles.find((a) => a.angle === activeAngle)?.label) ||
          t('kyc.photos.title')
        }
        guideText={
          (activeAngle && angles.find((a) => a.angle === activeAngle)?.guide) ||
          t('kyc.rc.captureGuide')
        }
        allowPlateMismatchSim
        onClose={() => setActiveAngle(null)}
        onCaptured={(uri) => void handleCaptured(uri)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearBtn: {
    minWidth: 48,
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
