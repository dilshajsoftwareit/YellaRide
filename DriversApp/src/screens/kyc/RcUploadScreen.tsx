import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  Icon,
  ScreenContainer,
  StatusChip,
  TextField,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { DigiLockerModal } from '../../components/kyc/DigiLockerModal';
import { InAppCameraModal } from '../../components/kyc/InAppCameraModal';
import { KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { useTheme } from '../../hooks/useTheme';
import { AccountStackParamList, OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { KycFuelType } from '../../types';
import { normalizeVehicleReg } from '../../utils/validators';

type Nav = NativeStackNavigationProp<OnboardingStackParamList & AccountStackParamList, 'RcUpload'>;
type Route = RouteProp<OnboardingStackParamList & AccountStackParamList, 'RcUpload'>;

export function RcUploadScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const isReupload = route.params?.isReupload;
  const inAccountFlow = route.params?.inAccountFlow;

  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const kycDrafts = useAppStore((s) => s.kycDrafts);
  const rcOcrResult = useAppStore((s) => s.rcOcrResult);
  const saveKycDraft = useAppStore((s) => s.saveKycDraft);
  const processRcUpload = useAppStore((s) => s.processRcUpload);
  const updateRcOcrDraft = useAppStore((s) => s.updateRcOcrDraft);
  const fetchDocViaDigiLocker = useAppStore((s) => s.fetchDocViaDigiLocker);

  const [frontUri, setFrontUri] = useState<string | undefined>(
    isReupload ? undefined : (rcOcrResult?.front_uri ?? kycDrafts.rcFrontUri),
  );
  const [backUri, setBackUri] = useState<string | undefined>(
    isReupload ? undefined : (rcOcrResult?.back_uri ?? kycDrafts.rcBackUri),
  );
  const [ocrReady, setOcrReady] = useState(!isReupload);
  const [cameraSide, setCameraSide] = useState<'front' | 'back' | null>(null);
  const [digiOpen, setDigiOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const runOcrCheck = async (nextFront: string, nextBack?: string) => {
    setLoading(true);
    setError(undefined);
    try {
      const ocr = await processRcUpload({ frontUri: nextFront, backUri: nextBack });
      setOcrReady(true);
      if (!ocr.quality_ok) {
        setError(ocr.quality_issues.join(' '));
      }
    } catch {
      setError(t('system.genericErrorBody'));
    } finally {
      setLoading(false);
    }
  };

  const applyCapturedSide = async (side: 'front' | 'back', uri: string) => {
    if (side === 'front') {
      setFrontUri(uri);
      await runOcrCheck(uri, backUri);
    } else {
      setBackUri(uri);
      saveKycDraft({ rcBackUri: uri });
      if (frontUri) {
        await runOcrCheck(frontUri, uri);
      }
    }
  };

  const clearSide = (side: 'front' | 'back') => {
    setError(undefined);
    setOcrReady(false);
    if (side === 'front') {
      setFrontUri(undefined);
      saveKycDraft({ rcFrontUri: undefined });
    } else {
      setBackUri(undefined);
      saveKycDraft({ rcBackUri: undefined });
    }
  };

  const pickFromGallery = async (side: 'front' | 'back') => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });
      if (!res.canceled && res.assets[0]) {
        await applyCapturedSide(side, res.assets[0].uri);
      }
    } catch {
      setError(t('system.genericErrorBody'));
    }
  };

  const handleCameraCaptured = async (uri: string) => {
    const side = cameraSide;
    setCameraSide(null);
    if (side) {
      await applyCapturedSide(side, uri);
    }
  };

  const handleDigiLocker = async (
    scenario?: 'valid' | 'name_mismatch' | 'expired' | 'blacklisted',
  ) => {
    setLoading(true);
    setError(undefined);
    try {
      const { callback } = await fetchDocViaDigiLocker({
        docType: 'RC',
        approved: true,
        mockScenario: scenario,
        isReupload,
      });
      setDigiOpen(false);
      setOcrReady(true);
      if (callback.rcData) {
        setFrontUri(callback.rcData.front_uri);
      }
      navigation.navigate('RcTally', { isReupload, inAccountFlow });
    } catch {
      setError(t('system.genericErrorBody'));
    } finally {
      setLoading(false);
    }
  };

  const canProceedToTally = Boolean(
    ocrReady &&
      rcOcrResult &&
      rcOcrResult.quality_ok &&
      (rcOcrResult.source === 'DIGILOCKER' || (frontUri && backUri)),
  );

  const renderSideCard = (side: 'front' | 'back', title: string, uri?: string) => {
    const isFileUri = Boolean(uri && !uri.startsWith('camera://'));
    return (
      <View style={styles.sideCard}>
        <View style={styles.sideHeader}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.bodyStrong, { color: colors.textPrimary }]}
          >
            {title}
          </Text>
          <StatusChip
            label={uri ? t('kyc.rc.captured') : t('kyc.rc.required')}
            tone={uri ? 'online' : 'warning'}
          />
        </View>
        {isFileUri && uri ? (
          <Image source={{ uri }} style={styles.previewImage} accessibilityLabel={title} />
        ) : null}
        <View style={styles.btnRow}>
          <AppButton
            label={uri ? t('kyc.rc.retakeCamera') : t('kyc.rc.camera')}
            variant="secondary"
            icon="Camera"
            style={{ flex: 1 }}
            onPress={() => setCameraSide(side)}
          />
          <AppButton
            label={t('kyc.rc.gallery')}
            variant="ghost"
            icon="Image"
            style={{ flex: 1 }}
            onPress={() => void pickFromGallery(side)}
          />
          {uri ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('kyc.identity.removeUploadedDoc', { doc: title })}
              onPress={() => clearSide(side)}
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
      </View>
    );
  };

  return (
    <ScreenContainer
      header={
        <KycStepperHeader
          title={t('kyc.rc.uploadTitle')}
          subtitle={t('kyc.rc.uploadSub')}
          currentStep="RC"
          onBack={() => navigation.goBack()}
        />
      }
      footer={
        <View style={{ gap: spacing.xs }}>
          <AppButton
            label={t('kyc.rc.confirmTallyCta')}
            variant="primary"
            icon="ArrowRight"
            loading={loading}
            disabled={!canProceedToTally}
            onPress={() => navigation.navigate('RcTally', { isReupload, inAccountFlow })}
          />
          <AppButton
            label={t('kyc.rc.fetchDigiCta')}
            variant="secondary"
            icon="ShieldCheck"
            disabled={loading}
            onPress={() => setDigiOpen(true)}
          />
        </View>
      }
    >
      <Card style={{ gap: spacing.sm, marginBottom: spacing.md }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textSecondary }]}
        >
          {t('kyc.rc.uploadGuide')}
        </Text>

        {renderSideCard('front', t('kyc.rc.frontTitle'), frontUri)}
        {renderSideCard('back', t('kyc.rc.backTitle'), backUri)}

        {error ? (
          <Card tinted style={{ borderColor: colors.danger, borderWidth: 1, gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Icon name="AlertTriangle" size={18} color={colors.danger} />
              <Text
                accessibilityRole="alert"
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.danger, flex: 1, fontWeight: '700' }]}
              >
                {error}
              </Text>
            </View>
          </Card>
        ) : null}
      </Card>

      {ocrReady && rcOcrResult && rcOcrResult.quality_ok ? (
        <Card style={{ gap: spacing.xs }}>
          <View style={styles.sideHeader}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.subtitle, { color: colors.textPrimary }]}
            >
              {t('kyc.rc.ocrFieldsTitle')}
            </Text>
            <StatusChip label={t('kyc.rc.qualityOk')} tone="online" />
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary }]}
          >
            {t('kyc.rc.ocrReviewHint')}
          </Text>

          <TextField
            label={t('kyc.rc.ocrRegLabel')}
            value={rcOcrResult.reg_no}
            autoCapitalize="characters"
            onChangeText={(txt) => updateRcOcrDraft({ reg_no: normalizeVehicleReg(txt) })}
          />
          <TextField
            label={t('kyc.rc.ocrMakeLabel')}
            value={rcOcrResult.make}
            onChangeText={(txt) => updateRcOcrDraft({ make: txt })}
          />
          <TextField
            label={t('kyc.rc.ocrModelLabel')}
            value={rcOcrResult.model}
            onChangeText={(txt) => updateRcOcrDraft({ model: txt })}
          />
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            <View style={{ flex: 1 }}>
              <TextField
                label={t('kyc.rc.ocrYearLabel')}
                keyboardType="number-pad"
                value={String(rcOcrResult.year)}
                onChangeText={(txt) =>
                  updateRcOcrDraft({ year: Number(txt.replace(/\D/g, '')) || rcOcrResult.year })
                }
              />
            </View>
            <View style={{ flex: 1 }}>
              <TextField
                label={t('kyc.rc.ocrFuelLabel')}
                value={rcOcrResult.fuel}
                onChangeText={(txt) => updateRcOcrDraft({ fuel: txt as KycFuelType })}
              />
            </View>
          </View>
        </Card>
      ) : null}

      <InAppCameraModal
        visible={cameraSide !== null}
        title={
          cameraSide === 'front' ? t('kyc.rc.captureFrontTitle') : t('kyc.rc.captureBackTitle')
        }
        guideText={t('kyc.rc.captureGuide')}
        onClose={() => setCameraSide(null)}
        onCaptured={(uri) => void handleCameraCaptured(uri)}
      />

      <DigiLockerModal
        visible={digiOpen}
        docType="RC"
        loading={loading}
        onClose={() => setDigiOpen(false)}
        onApprove={(scenario) => void handleDigiLocker(scenario)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  sideCard: {
    gap: 8,
    paddingTop: 6,
  },
  sideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewImage: {
    width: '100%',
    height: 110,
    borderRadius: 8,
  },
  clearBtn: {
    minWidth: 48,
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
