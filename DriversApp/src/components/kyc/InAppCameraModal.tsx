import { useUiText } from '../../i18n/useUiText';
import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { AppButton, Card, Icon, ScreenContainer, ScreenHeader } from '../index';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { isMockKycProvider } from '../../services/kyc';
import { locationService } from '../../services/location/locationService';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

interface InAppCameraModalProps {
  visible: boolean;
  title: string;
  guideText: string;
  onClose: () => void;
  onCaptured: (uri: string) => void;
  allowPlateMismatchSim?: boolean;
}

export function InAppCameraModal({
  visible,
  title,
  guideText,
  onClose,
  onCaptured,
  allowPlateMismatchSim = false,
}: InAppCameraModalProps) {
  const ui = useUiText();
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<React.ComponentRef<typeof CameraView>>(null);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string>();
  const isMock = isMockKycProvider() && isDemoMode();

  const handleCaptureLive = async () => {
    setError(undefined);
    setCapturing(true);
    try {
      if (cameraRef.current && typeof cameraRef.current.takePictureAsync === 'function') {
        const photo = await cameraRef.current.takePictureAsync({ quality: 0.75 });
        if (photo?.uri) {
          onCaptured(photo.uri);
          return;
        }
      }
      onCaptured(`camera://live-${Date.now()}.jpg`);
    } catch {
      setError(t('kyc.camera.shutterError'));
    } finally {
      setCapturing(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer
        header={<ScreenHeader title={title} onBack={onClose} />}
        footer={
          <View style={{ gap: spacing.xs }}>
            {permission?.granted ? (
              <AppButton
                label={t('kyc.camera.captureLiveCta')}
                variant="primary"
                icon="Camera"
                loading={capturing}
                onPress={() => void handleCaptureLive()}
              />
            ) : (
              <AppButton
                label={
                  permission?.canAskAgain === false
                    ? t('kyc.camera.openSettingsCta')
                    : t('kyc.camera.allowCameraCta')
                }
                variant="primary"
                icon="Camera"
                onPress={() => {
                  if (permission?.canAskAgain === false) {
                    void locationService.openAppSettings();
                  } else {
                    void requestPermission();
                  }
                }}
              />
            )}
            {isMock ? (
              <View style={{ gap: spacing.xs }}>
                <AppButton
                  label={ui("Mock Camera: Capture Clear Photo")}
                  variant="secondary"
                  icon="CheckCircle2"
                  onPress={() => onCaptured(`camera://mock-valid-${Date.now()}.jpg`)}
                />
                {allowPlateMismatchSim ? (
                  <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                    <AppButton
                      label={ui("Sim: Plate Mismatch")}
                      variant="ghost"
                      style={{ flex: 1 }}
                      onPress={() => onCaptured(`camera://mock-wrong_plate-${Date.now()}.jpg`)}
                    />
                    <AppButton
                      label={ui("Sim: Blur/Dark")}
                      variant="ghost"
                      style={{ flex: 1 }}
                      onPress={() => onCaptured(`camera://mock-blur-${Date.now()}.jpg`)}
                    />
                  </View>
                ) : (
                  <AppButton
                    label={ui("Sim: Blurry / Glare RC")}
                    variant="ghost"
                    onPress={() => onCaptured(`camera://mock-blur-glare-${Date.now()}.jpg`)}
                  />
                )}
              </View>
            ) : null}
          </View>
        }
      >
        <Card style={{ gap: spacing.md }}>
          <View
            style={[
              styles.viewfinder,
              {
                borderRadius: radii.lg,
                borderColor: colors.primary,
                backgroundColor: colors.surfaceTinted,
              },
            ]}
          >
            {permission?.granted ? (
              <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
            ) : (
              <View style={{ alignItems: 'center', gap: spacing.sm, padding: spacing.lg }}>
                <Icon name="Camera" size={48} color={colors.primary} />
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.bodyStrong, { color: colors.textPrimary, textAlign: 'center' }]}
                >
                  {t('kyc.camera.permRequiredTitle')}
                </Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
                >
                  {t('kyc.camera.permRequiredBody')}
                </Text>
              </View>
            )}
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {guideText}
          </Text>
          {error ? (
            <Text
              accessibilityRole="alert"
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.danger, textAlign: 'center' }]}
            >
              {error}
            </Text>
          ) : null}
        </Card>
      </ScreenContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  viewfinder: {
    height: 300,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
