import { useUiText } from '../../i18n/useUiText';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AppButton, Card, ProgressBar, ScreenContainer, StatusChip } from '../../components';
import { InAppCameraModal } from '../../components/kyc/InAppCameraModal';
import { KycStepperHeader } from '../../components/kyc/KycStepperHeader';
import { FadeUp } from '../../components/ScreenMotion';
import { VehiclePhotoRowCard } from '../../components/kyc/VehiclePhotoRowCard';
import { useTheme } from '../../hooks/useTheme';
import { AccountStackParamList, OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { VehiclePhotoAngle } from '../../types';

type Routes = OnboardingStackParamList & AccountStackParamList;

const ANGLES: { angle: VehiclePhotoAngle; label: string }[] = [
  { angle: 'front', label: 'Front' },
  { angle: 'back', label: 'Back' },
  { angle: 'left', label: 'Left' },
  { angle: 'right', label: 'Right' },
];

export function VehiclePhotosScreen() {
  const ui = useUiText();
  const nav = useNavigation<NativeStackNavigationProp<Routes>>();
  const route = useRoute<RouteProp<Routes, 'VehiclePhotos'>>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const photos = useAppStore((s) => s.vehiclePhotos);
  const vehicle = useAppStore((s) => s.kycVehicle);
  const capture = useAppStore((s) => s.captureAndVerifyVehiclePhoto);
  const clear = useAppStore((s) => s.clearVehiclePhotos);
  const [angle, setAngle] = useState<VehiclePhotoAngle | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const count = photos.filter((p) => p.verified).length;
  const prevCount = useRef(count);

  useEffect(() => {
    if (count === 4 && prevCount.current < 4) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
    }
    prevCount.current = count;
  }, [count]);

  return (
    <ScreenContainer
      header={
        <KycStepperHeader
          title={t('kyc.photos.title')}
          subtitle={t('kyc.photos.subtitle')}
          currentStep="PHOTOS"
          onBack={() => nav.goBack()}
        />
      }
      footer={
        <AppButton
          label={t('common.continue')}
          disabled={count !== 4 || busy}
          onPress={() => nav.navigate(route.params?.inAccountFlow ? 'MyDocuments' : 'KycHub')}
        />
      }
    >
      <View style={{ gap: spacing.sm }}>
        <FadeUp>
        <Card style={{ gap: spacing.xs }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.sectionTitle, { color: colors.textPrimary }]}
          >
            {count}/4 verified
          </Text>
          <ProgressBar progress={count / 4} tone={count === 4 ? 'online' : 'primary'} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary }]}
          >
            Park safely and fit the whole vehicle in each photo. Keep the plate readable and match
            it to {vehicle?.reg_no ?? 'your RC'}.
          </Text>
        </Card>
        </FadeUp>

        <View style={{ gap: spacing.sm }}>
          {ANGLES.map(({ angle: a, label }, i) => {
            const entry = photos.find((p) => p.angle === a);
            return (
              <FadeUp key={a} delay={150 + i * 90}>
              <VehiclePhotoRowCard
                angle={a}
                label={ui(label)}
                uri={entry?.uri}
                verified={Boolean(entry?.verified)}
                needsRetake={Boolean(entry && !entry.verified)}
                failureReason={entry?.failure_reason}
                disabled={busy}
                onCapture={() => setAngle(a)}
                onRemove={() => clear(a)}
              />
              </FadeUp>
            );
          })}
        </View>

        {busy ? <StatusChip label={ui("Checking plate and vehicle…")} tone="info" /> : null}
        {error ? (
          <Text
            accessibilityRole="alert"
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.danger }]}
          >
            {error}
          </Text>
        ) : null}
      </View>

      <InAppCameraModal
        visible={angle !== null}
        title={`${ui("Vehicle")} ${angle ? ui(angle) : ""}`}
        guideText={`Keep the whole ${angle ?? ''} side inside the frame and the number plate readable.`}
        onClose={() => setAngle(null)}
        onCaptured={async (uri) => {
          const active = angle;
          setAngle(null);
          if (!active) return;
          setBusy(true);
          setError('');
          try {
            await capture({ angle: active, photoUri: uri });
          } catch {
            setError('Photo check failed. Please retake and retry.');
          } finally {
            setBusy(false);
          }
        }}
      />
    </ScreenContainer>
  );
}