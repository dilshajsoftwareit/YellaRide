import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatDistance, formatINR, formatMinutes } from '../../utils/format';
import { AppButton } from '../AppButton';
import { BottomSheet } from '../BottomSheet';
import { Card } from '../Card';
import { Icon } from '../Icon';
import { StatusChip } from '../StatusChip';

export function QueuedNextRideBanner() {
  const { colors, spacing, typography, radii } = useTheme();
  const { t } = useTranslation();

  const nextRide = useAppStore((s) => s.nextRide);
  const unreadCount = useAppStore((s) => s.nextRideUnreadChatCount);
  const cancelNextRide = useAppStore((s) => s.cancelNextRide);
  const showToast = useAppStore((s) => s.showToast);

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  if (!nextRide) {
    return null;
  }

  const riderFullName = nextRide.rider.name;
  const riderFirstName = riderFullName.trim().split(/\s+/)[0] || riderFullName;
  const pickupLabel = nextRide.pickup.address.split(',')[0] || nextRide.pickup.address;

  const handleConfirmCancel = async () => {
    setCancelling(true);
    try {
      await cancelNextRide('Cancelled by driver while on active trip');
      setConfirmCancelOpen(false);
      setDetailsOpen(false);
      showToast(t('ride.nextRideCancelledToast'), 'info');
    } catch {
      showToast(t('system.genericErrorBody'), 'warning');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <Card
        padding={12}
        style={[
          styles.banner,
          {
            borderColor: `${colors.primary}55`,
            backgroundColor: `${colors.primary}10`,
            borderRadius: radii.lg,
          },
        ]}
      >
        <View style={[styles.topRow, { gap: spacing.xs }]}>
          <View style={styles.summaryWrap}>
            <View style={styles.badgeRow}>
              <StatusChip label={t('ride.queuedChip')} tone="info" icon="Clock" />
              {unreadCount > 0 ? (
                <StatusChip
                  label={t('ride.unreadChatBadge', { count: unreadCount })}
                  tone="warning"
                  icon="MessageSquare"
                />
              ) : null}
            </View>
            <Text
              numberOfLines={2}
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[
                typography.bodyStrong,
                { color: colors.textPrimary, marginTop: 4 },
              ]}
            >
              {t('ride.nextRideBanner', { pickup: pickupLabel, rider: riderFirstName })}
            </Text>
          </View>
        </View>

        <View style={[styles.actionsRow, { gap: spacing.xs, marginTop: spacing.xs }]}>
          <Pressable
            onPress={() => setDetailsOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('ride.viewNextRideDetails')}
            style={({ pressed }) => [
              styles.actionBtn,
              {
                borderColor: colors.glassBorder,
                backgroundColor: colors.glassTile,
                borderRadius: radii.md,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Icon name="Info" size={15} color={colors.textPrimary} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { fontWeight: '700', color: colors.textPrimary }]}
            >
              {t('ride.viewNextRideDetails')}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setConfirmCancelOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('ride.cancelQueuedRide')}
            style={({ pressed }) => [
              styles.actionBtn,
              {
                borderColor: `${colors.danger}44`,
                backgroundColor: `${colors.danger}12`,
                borderRadius: radii.md,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Icon name="XCircle" size={15} color={colors.danger} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { fontWeight: '700', color: colors.danger }]}
            >
              {t('common.cancel')}
            </Text>
          </Pressable>
        </View>
      </Card>

      <BottomSheet visible={detailsOpen} onClose={() => setDetailsOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View>
            <StatusChip label={t('ride.queuedChip')} tone="info" icon="Clock" />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.sectionTitle, { color: colors.textPrimary, marginTop: 6 }]}
            >
              {t('ride.nextRideDetailsTitle')}
            </Text>
          </View>

          <View
            style={[
              styles.detailCard,
              { backgroundColor: colors.glassTile, borderRadius: radii.md },
            ]}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.bodyStrong, { color: colors.textPrimary }]}
            >
              {riderFullName}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.body, { color: colors.textSecondary, marginTop: 4 }]}
            >
              {t('ride.pickup')}: {nextRide.pickup.address}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.body, { color: colors.textSecondary, marginTop: 2 }]}
            >
              {t('ride.drop')}: {nextRide.drop.address}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.bodyStrong, { color: colors.primary, marginTop: 8 }]}
            >
              {formatINR(nextRide.fare)} · {formatDistance(nextRide.distanceKm)} ·{' '}
              {formatMinutes(nextRide.etaMinutes)}
            </Text>
          </View>

          <View style={{ gap: spacing.xs }}>
            <AppButton
              label={t('common.done')}
              variant="secondary"
              onPress={() => setDetailsOpen(false)}
            />
            <AppButton
              label={t('ride.cancelQueuedRide')}
              variant="danger"
              onPress={() => {
                setDetailsOpen(false);
                setConfirmCancelOpen(true);
              }}
            />
          </View>
        </View>
      </BottomSheet>

      <BottomSheet
        visible={confirmCancelOpen}
        onClose={() => {
          if (!cancelling) setConfirmCancelOpen(false);
        }}
      >
        <View style={{ gap: spacing.md }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.sectionTitle, { color: colors.textPrimary }]}
          >
            {t('ride.cancelQueuedConfirmTitle')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary }]}
          >
            {t('ride.cancelQueuedConfirmBody', { rider: riderFirstName })}
          </Text>
          <View style={{ gap: spacing.xs }}>
            <AppButton
              label={t('ride.confirmCancelQueuedAction')}
              variant="danger"
              loading={cancelling}
              onPress={() => void handleConfirmCancel()}
            />
            <AppButton
              label={t('ride.keepQueuedRide')}
              variant="secondary"
              disabled={cancelling}
              onPress={() => setConfirmCancelOpen(false)}
            />
          </View>
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryWrap: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionBtn: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  detailCard: {
    padding: 12,
  },
});
