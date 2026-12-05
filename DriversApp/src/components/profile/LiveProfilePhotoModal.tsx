import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Modal, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  Icon,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
} from '../index';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { locationService } from '../../services/location/locationService';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { cleanupTempPhotoUri, isLowStorageError } from '../../utils/profilePhoto';

interface LiveProfilePhotoModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function LiveProfilePhotoModal({
  visible,
  onClose,
  onSuccess,
}: LiveProfilePhotoModalProps) {
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<React.ComponentRef<typeof CameraView>>(null);

  const submitProfilePhoto = useAppStore((s) => s.submitProfilePhoto);
  const showToast = useAppStore((s) => s.showToast);

  const [captured, setCaptured] = useState<{ uri: string; width?: number; height?: number } | null>(
    null,
  );
  const [capturing, setCapturing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [unavailableMsg, setUnavailableMsg] = useState<string | null>(null);

  const handleClose = () => {
    if (captured?.uri) {
      void cleanupTempPhotoUri(captured.uri);
    }
    setCaptured(null);
    setStatusError(null);
    setUnavailableMsg(null);
    onClose();
  };

  const handleRetake = () => {
    if (captured?.uri) {
      void cleanupTempPhotoUri(captured.uri);
    }
    setCaptured(null);
    setStatusError(null);
    setUnavailableMsg(null);
  };

  const handleCapture = async () => {
    setStatusError(null);
    setUnavailableMsg(null);
    setCapturing(true);
    try {
      if (cameraRef.current && typeof cameraRef.current.takePictureAsync === 'function') {
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.65,
          exif: false,
        });
        if (photo?.uri) {
          setCaptured({ uri: photo.uri, width: photo.width, height: photo.height });
          return;
        }
      }
      if (process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode()) {
        setCaptured({ uri: `camera://live-profile-${Date.now()}.jpg`, width: 720, height: 720 });
        return;
      }
      setStatusError(t('account.photo.captureFailed'));
    } catch (err) {
      setStatusError(
        isLowStorageError(err)
          ? t('account.photo.lowStorageError')
          : t('account.photo.captureFailed'),
      );
    } finally {
      setCapturing(false);
    }
  };

  const handleUpload = async () => {
    if (!captured) return;
    setUploading(true);
    setStatusError(null);
    setUnavailableMsg(null);
    try {
      const res = await submitProfilePhoto({
        uri: captured.uri,
        width: captured.width,
        height: captured.height,
        exifStripped: true,
      });
      if (!res.ok) {
        if (res.unavailable) {
          setUnavailableMsg(t('account.photo.unavailableRelease'));
        } else {
          setStatusError(res.reason ?? t('account.photo.uploadFailed'));
        }
        return;
      }
      showToast(t('account.photo.pendingToast'), 'success');
      setCaptured(null);
      onSuccess?.();
      onClose();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : t('account.photo.uploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const renderFooter = () => {
    if (!permission?.granted) {
      return (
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
      );
    }

    if (captured) {
      return (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <AppButton
            label={t('onboarding.retake')}
            variant="secondary"
            disabled={uploading}
            onPress={handleRetake}
            style={{ flex: 1 }}
          />
          <AppButton
            label={statusError ? t('common.retry') : t('account.photo.usePhotoCta')}
            variant="primary"
            icon="CheckCircle2"
            loading={uploading}
            onPress={() => void handleUpload()}
            style={{ flex: 1 }}
          />
        </View>
      );
    }

    return (
      <AppButton
        label={t('account.photo.captureCta')}
        variant="primary"
        icon="Camera"
        loading={capturing}
        onPress={() => void handleCapture()}
      />
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <ScreenContainer
        header={<ScreenHeader title={t('account.photo.modalTitle')} onBack={handleClose} />}
        footer={renderFooter()}
      >
        <View style={{ gap: spacing.md }}>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: 4 }}>
              <StatusChip label={t('account.photo.liveOnlyBadge')} tone="info" icon="Camera" />
            </View>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textSecondary }]}>
              {t('account.photo.guideHint')}
            </Text>
          </Card>

          {!permission?.granted ? (
            <Card style={styles.permissionCard}>
              <Icon name="Camera" size={34} color={colors.primary} />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.subtitle, { color: colors.textPrimary, textAlign: 'center' }]}
              >
                {t('account.photo.cameraNeededTitle')}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
              >
                {t('account.photo.cameraNeededBody')}
              </Text>
            </Card>
          ) : captured ? (
            <View
              style={[
                styles.previewWrap,
                { borderRadius: radii.lg, borderColor: colors.primary, backgroundColor: colors.glassTile },
              ]}
            >
              <Image source={{ uri: captured.uri }} style={styles.previewImage} resizeMode="cover" />
              <View style={styles.captionOverlay}>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textPrimary }]}>
                  {t('account.photo.previewNote')}
                </Text>
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.cameraWrap,
                { borderRadius: radii.lg, borderColor: colors.primary, backgroundColor: colors.glassTile },
              ]}
            >
              <CameraView ref={cameraRef} style={styles.camera} facing="front" />
              <View style={styles.faceGuideOverlay} pointerEvents="none">
                <View style={[styles.faceRing, { borderColor: colors.primary }]} />
              </View>
            </View>
          )}

          {unavailableMsg ? (
            <Card style={{ backgroundColor: colors.warningSoft, borderColor: colors.warning }}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textPrimary }]}>
                {unavailableMsg}
              </Text>
            </Card>
          ) : null}

          {statusError ? (
            <Card style={{ backgroundColor: colors.dangerSoft, borderColor: colors.danger }}>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.danger }]}>
                {statusError}
              </Text>
            </Card>
          ) : null}
        </View>
      </ScreenContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  permissionCard: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 28,
  },
  cameraWrap: {
    height: 360,
    overflow: 'hidden',
    borderWidth: 1.5,
  },
  camera: {
    flex: 1,
  },
  faceGuideOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceRing: {
    width: 210,
    height: 250,
    borderRadius: 120,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  previewWrap: {
    height: 360,
    overflow: 'hidden',
    borderWidth: 1.5,
  },
  previewImage: {
    flex: 1,
    width: '100%',
  },
  captionOverlay: {
    padding: 10,
    alignItems: 'center',
  },
});
