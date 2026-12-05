import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton, Card, Icon, StatusChip } from '../index';
import { useTheme } from '../../hooks/useTheme';
import { notificationService } from '../../services/notifications/notificationService';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY } from '../../theme';
import { formatIstTime12h } from '../../utils/istDate';
import { isWithinStartHeadingWindow } from '../../utils/scheduledRideStateMachine';

interface ScheduledReminderBannerProps {
  onOpenRide: (rideId: string) => void;
  onStartedHeading?: () => void;
}

export function ScheduledReminderBanner({
  onOpenRide,
  onStartedHeading,
}: ScheduledReminderBannerProps) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const scheduledRides = useAppStore((s) => s.scheduledRides);
  const activeReminder = useAppStore((s) => s.scheduledActiveReminder);
  const alertNotice = useAppStore((s) => s.scheduledAlertNotice);
  const notifDenied = useAppStore((s) => s.scheduledNotifPermissionDenied);
  const notifDismissed = useAppStore((s) => s.scheduledNotifPermissionDismissed);
  const startHeadingScheduledRide = useAppStore((s) => s.startHeadingScheduledRide);
  const dismissScheduledReminder = useAppStore((s) => s.dismissScheduledReminder);
  const dismissScheduledAlertNotice = useAppStore((s) => s.dismissScheduledAlertNotice);
  const dismissScheduledNotifPermPrompt = useAppStore((s) => s.dismissScheduledNotifPermPrompt);

  const reminderRide = activeReminder
    ? scheduledRides.find((r) => r.id === activeReminder.rideId)
    : undefined;
  const canStartHeading = Boolean(reminderRide && isWithinStartHeadingWindow(reminderRide));
  const isConflict =
    activeReminder?.kind === 'conflict_t30' || activeReminder?.kind === 'conflict_t10';

  return (
    <View style={{ gap: spacing.xs }}>
      {alertNotice ? (
        <Card
          tinted
          style={{
            borderColor: colors.danger,
            borderWidth: 1,
            gap: spacing.xs,
            marginBottom: spacing.xs,
          }}
        >
          <View style={styles.row}>
            <Icon name="AlertTriangle" size={18} color={colors.danger} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.bodyStrong, { color: colors.danger, flex: 1 }]}
            >
              {alertNotice.status === 'CANCELLED_BY_RIDER'
                ? t('scheduled.riderCancelledBanner')
                : t('scheduled.reassignedBanner')}
            </Text>
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary }]}
          >
            {alertNotice.reason}
          </Text>
          <AppButton
            label={t('common.ok')}
            variant="secondary"
            onPress={dismissScheduledAlertNotice}
          />
        </Card>
      ) : null}

      {activeReminder && reminderRide ? (
        <Card
          tinted
          style={{
            borderColor: isConflict || activeReminder.kind === 't10' ? colors.warning : colors.primary,
            borderWidth: 1,
            gap: spacing.xs,
            marginBottom: spacing.xs,
          }}
        >
          <View style={styles.row}>
            <StatusChip
              label={
                isConflict
                  ? t('scheduled.reminderConflictChip')
                  : activeReminder.kind === 't10'
                    ? t('scheduled.reminder10Chip')
                    : activeReminder.kind === 't30'
                      ? t('scheduled.reminder30Chip')
                      : t('scheduled.reminderAcceptedChip')
              }
              tone={isConflict || activeReminder.kind === 't10' ? 'warning' : 'info'}
              icon="Bell"
            />
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.bodyStrong, { color: colors.textPrimary }]}
          >
            {isConflict
              ? t('scheduled.reminderConflictBody', {
                  time: formatIstTime12h(activeReminder.pickupAt),
                  area: activeReminder.area,
                })
              : t('scheduled.reminderBody', {
                  time: formatIstTime12h(activeReminder.pickupAt),
                  area: activeReminder.area,
                })}
          </Text>
          <View style={[styles.btnRow, { gap: spacing.xs }]}>
            <AppButton
              label={t('scheduled.viewRideCta')}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => onOpenRide(activeReminder.rideId)}
            />
            {canStartHeading && !isConflict ? (
              <AppButton
                label={t('scheduled.startHeadingCta')}
                variant="primary"
                style={{ flex: 1 }}
                onPress={async () => {
                  const started = await startHeadingScheduledRide(activeReminder.rideId);
                  if (started) {
                    onStartedHeading?.();
                  }
                }}
              />
            ) : (
              <AppButton
                label={t('common.close')}
                variant="ghost"
                onPress={dismissScheduledReminder}
              />
            )}
          </View>
        </Card>
      ) : null}

      {notifDenied && !notifDismissed ? (
        <Card
          tinted
          style={{
            borderColor: colors.warning,
            borderWidth: 1,
            gap: spacing.xs,
            marginBottom: spacing.xs,
          }}
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textPrimary }]}
          >
            {t('scheduled.notifPermDeniedHint')}
          </Text>
          <View style={[styles.btnRow, { gap: spacing.xs }]}>
            <AppButton
              label={t('onboarding.blockedOpenSettings')}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => void notificationService.openAppSettings()}
            />
            <AppButton
              label={t('common.close')}
              variant="ghost"
              onPress={dismissScheduledNotifPermPrompt}
            />
          </View>
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
});
