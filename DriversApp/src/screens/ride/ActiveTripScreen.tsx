import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconButton,
  MapView,
  QueuedNextRideBanner,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
  StepTimeline,
} from '../../components';
import { isDemoMode } from '../../config/policy';
import { ScheduledReminderBanner } from '../../components/scheduled/ScheduledReminderBanner';
import { useAndroidBackGuard } from '../../hooks/useAndroidBackGuard';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useTheme } from '../../hooks/useTheme';
import { RideOverlayStackParamList, RootStackParamList } from '../../navigation/types';
import { apiService } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import { NextRideRequestSheet } from './NextRideRequestSheet';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { RideStatus } from '../../types';
import { formatDistance, formatINR, formatMinutes } from '../../utils/format';

type Nav = CompositeNavigationProp<
  NativeStackNavigationProp<RideOverlayStackParamList, 'ActiveTrip'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function ActiveTripScreen() {
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const activeRide = useAppStore((s) => s.activeRide);
  const nextRide = useAppStore((s) => s.nextRide);
  const coords = useAppStore((s) => s.coords);
  const completeTrip = useAppStore((s) => s.completeTrip);
  const showToast = useAppStore((s) => s.showToast);

  const [loading, setLoading] = useState(false);
  const completionStartedRef = useRef(false);

  useAndroidBackGuard(true, () => {
    showToast('Cannot exit during an active trip.', 'warning');
  });

  const handleComplete = useDebouncePress(async () => {
    if (activeRide?.status === RideStatus.COMPLETED) {
      navigation.replace('TripCompleted');
      return;
    }
    if (completionStartedRef.current) return;
    completionStartedRef.current = true;
    setLoading(true);
    try {
      await completeTrip();
      navigation.replace('TripCompleted');
    } catch {
      completionStartedRef.current = false;
      showToast('Could not complete this trip. Please retry.', 'warning');
    } finally {
      setLoading(false);
    }
  });

  if (!activeRide) return null;

  const handleShareTrip = async () => {
    const res = await apiService.safety.shareLiveTrip(activeRide.id);
    await Share.share({
      message: `Track my YellaRide trip with ${activeRide.rider.name}: ${res.shareUrl}`,
    });
  };

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t('ride.activeTrip')}
          subtitle={`${formatMinutes(activeRide.etaMinutes)} • ${formatDistance(activeRide.distanceKm)}`}
          right={
            <IconButton
              icon="ShieldAlert"
              variant="danger"
              accessibilityLabel={t('ride.sos')}
              onPress={() => navigation.navigate('SOS', { rideId: activeRide.id })}
            />
          }
        />
      }
      footer={
        <AppButton
          label={t('ride.completeTrip')}
          variant="primary"
          icon="CheckCircle2"
          loading={loading}
          onPress={() => void handleComplete()}
        />
      }
    >
      <Card style={{ padding: 6, marginBottom: spacing.md }}>
        <MapView
          driverCoords={coords}
          pickup={activeRide.pickup}
          drop={activeRide.drop}
          isOnline
          height={216}
        />
      </Card>

      <Card animateIn style={{ gap: spacing.sm, marginBottom: spacing.md }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.xs,
          }}
        >
          <StatusChip
            label={`${activeRide.rider.name} • ${formatINR(activeRide.fare)}`}
            tone="online"
          />
          <AppButton
            label={t('ride.shareTrip')}
            variant="ghost"
            icon="Share2"
            onPress={() => void handleShareTrip()}
          />
        </View>
        <StepTimeline
          steps={[
            { label: t('ride.pickup'), detail: activeRide.pickup.address, state: 'done' },
            { label: t('ride.drop'), detail: activeRide.drop.address, state: 'active' },
          ]}
        />
      </Card>

      <QueuedNextRideBanner />
      <ScheduledReminderBanner
        onOpenRide={(rideId) =>
          navigation.navigate('Main', {
            screen: 'ScheduledTab',
            params: { screen: 'ScheduledRideDetail', params: { rideId } },
          })
        }
      />

      {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() && !nextRide ? (
        <NextRideRequestSheet />
      ) : null}
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}
      >
        Hardware back is locked while a trip is in progress.
      </Text>
    </ScreenContainer>
  );
}
