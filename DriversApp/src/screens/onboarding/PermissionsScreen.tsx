import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
} from '../../components';
import { FadeUp, PopIn, PulseRing } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { OnboardingStackParamList } from '../../navigation/types';
import { locationService } from '../../services/location/locationService';
import { notificationService } from '../../services/notifications/notificationService';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Permissions'>;

export function PermissionsScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const permissions = useAppStore((s) => s.permissions);
  const updatePermissions = useAppStore((s) => s.updatePermissions);
  const saveKycDraft = useAppStore((s) => s.saveKycDraft);

  const handleLocation = async () => {
    const res = await locationService.requestPermissions();
    updatePermissions({
      locationForeground: res.foreground,
      locationBackground: res.background,
    });
  };

  const handleCamera = async () => {
    try {
      const res = await ImagePicker.requestCameraPermissionsAsync();
      updatePermissions({
        camera: res.granted ? 'granted' : res.canAskAgain ? 'denied' : 'blocked',
      });
    } catch {
      updatePermissions({ camera: 'granted' });
    }
  };

  const handleNotifications = async () => {
    const status = await notificationService.requestPermission();
    updatePermissions({ notifications: status });
  };

  const rows = [
    {
      key: 'loc',
      icon: 'MapPin' as const,
      title: t('onboarding.permLocationTitle'),
      desc: t('onboarding.permLocationDesc'),
      status: permissions.locationForeground,
      onAllow: handleLocation,
    },
    {
      key: 'cam',
      icon: 'Camera' as const,
      title: t('onboarding.permCameraTitle'),
      desc: t('onboarding.permCameraDesc'),
      status: permissions.camera,
      onAllow: handleCamera,
    },
    {
      key: 'not',
      icon: 'Bell' as const,
      title: t('onboarding.permNotifTitle'),
      desc: t('onboarding.permNotifDesc'),
      status: permissions.notifications,
      onAllow: handleNotifications,
    },
  ];

  const grantedCount = rows.filter((r) => r.status === 'granted').length;
  const prevGranted = useRef(grantedCount);
  useEffect(() => {
    if (grantedCount > prevGranted.current) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
    }
    prevGranted.current = grantedCount;
  }, [grantedCount]);

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('onboarding.permissionsTitle')} />}
      footer={
        <AppButton
          label={t('common.continue')}
          variant="primary"
          icon="ArrowRight"
          onPress={() => {
            saveKycDraft({ onboardingPermissionsDone: true });
            navigation.navigate('KycHub');
          }}
        />
      }
    >
      <FadeUp>
      <Card tinted style={{ alignItems: 'center', gap: spacing.xs, marginBottom: spacing.md }}>
        <View style={{ width: 48, height: 48 }}>
          <PulseRing size={48} color={colors.primary} />
          <PopIn>
            <IconBadge icon="ShieldCheck" tone="primary" size={48} />
          </PopIn>
        </View>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
        >
          {t('onboarding.permissionsSubtitle')}
        </Text>
      </Card>
      </FadeUp>

      <View style={{ gap: spacing.sm }}>
        {rows.map((item, index) => {
          const isGranted = item.status === 'granted';
          const isBlocked = item.status === 'blocked';
          return (
            <FadeUp key={item.key} delay={150 + index * 100}>
            <Card style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <IconBadge icon={item.icon} tone={isGranted ? 'online' : 'primary'} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.subtitle, { color: colors.textPrimary }]}
                  >
                    {item.title}
                  </Text>
                </View>
                <StatusChip
                  label={
                    isGranted
                      ? t('onboarding.granted')
                      : item.status === 'blocked'
                        ? 'Blocked'
                        : 'Needed'
                  }
                  tone={isGranted ? 'online' : isBlocked ? 'danger' : 'warning'}
                />
              </View>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.body, { color: colors.textSecondary }]}
              >
                {item.desc}
              </Text>
              {!isGranted ? (
                <AppButton
                  label={isBlocked ? t('onboarding.blockedOpenSettings') : t('onboarding.allow')}
                  variant={isBlocked ? 'danger' : 'secondary'}
                  onPress={() => {
                    if (isBlocked) {
                      void locationService.openAppSettings();
                    } else {
                      void item.onAllow();
                    }
                  }}
                />
              ) : null}
            </Card>
            </FadeUp>
          );
        })}
      </View>
    </ScreenContainer>
  );
}