import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Card, Icon, StatusChip } from '../index';
import { StatusTone } from '../StatusChip';
import { GlassPressable as Pressable } from '../glass/GlassPressable';
import { IconName } from '../Icon';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { ScheduledRide, ScheduledRideStatus } from '../../types';
import { formatDistance, formatMinutes, formatPaise } from '../../utils/format';
import { formatIstDate, formatIstTime12h } from '../../utils/istDate';
import {
  computeScheduledNetEstimate,
  isPriorityOffer,
} from '../../utils/scheduledRideStateMachine';

export function getScheduledStatusMeta(status: ScheduledRideStatus): {
  labelKey: string;
  tone: StatusTone;
  icon: IconName;
} {
  switch (status) {
    case 'OFFERED':
      return { labelKey: 'scheduled.status.offered', tone: 'info', icon: 'Clock' };
    case 'ACCEPTED':
      return { labelKey: 'scheduled.status.accepted', tone: 'online', icon: 'CheckCircle2' };
    case 'EN_ROUTE':
      return { labelKey: 'scheduled.status.enRoute', tone: 'info', icon: 'Navigation' };
    case 'ARRIVED':
      return { labelKey: 'scheduled.status.arrived', tone: 'accent', icon: 'MapPin' };
    case 'STARTED':
      return { labelKey: 'scheduled.status.started', tone: 'online', icon: 'Car' };
    case 'COMPLETED':
      return { labelKey: 'scheduled.status.completed', tone: 'online', icon: 'BadgeCheck' };
    case 'RELEASED':
      return { labelKey: 'scheduled.status.released', tone: 'offline', icon: 'RefreshCw' };
    case 'CANCELLED_BY_RIDER':
      return { labelKey: 'scheduled.status.cancelledByRider', tone: 'danger', icon: 'XCircle' };
    case 'REASSIGNED':
      return { labelKey: 'scheduled.status.reassigned', tone: 'warning', icon: 'AlertTriangle' };
    case 'EXPIRED':
    default:
      return { labelKey: 'scheduled.status.expired', tone: 'offline', icon: 'Clock' };
  }
}

function getOfferCountdownLabel(
  offerExpiresAt: string,
  nowMs: number,
  t: (k: string, o: Record<string, number>) => string,
): string {
  const diffSec = Math.max(0, Math.floor((Date.parse(offerExpiresAt) - nowMs) / 1000));
  if (diffSec < 60) {
    return t('scheduled.offerExpiresSec', { seconds: diffSec });
  }
  const mins = Math.ceil(diffSec / 60);
  return t('scheduled.offerExpiresMin', { minutes: mins });
}

interface ScheduledRideCardProps {
  ride: ScheduledRide;
  nowMs?: number;
  hasPan?: boolean;
  onPress: () => void;
  showReferenceId?: boolean;
}

export function ScheduledRideCard({
  ride,
  nowMs,
  hasPan = true,
  onPress,
  showReferenceId = false,
}: ScheduledRideCardProps) {
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const [fallbackNowMs] = useState(() => Date.now());
  const effectiveNowMs = nowMs ?? fallbackNowMs;

  const statusMeta = getScheduledStatusMeta(ride.status);
  const priority = ride.status === 'OFFERED' && isPriorityOffer(ride, effectiveNowMs);
  const settlement = computeScheduledNetEstimate(
    ride.finalFarePaise ?? ride.fareEstimatePaise,
    ride.paymentMethod,
    hasPan,
  );
  const pickupTimeStr = formatIstTime12h(ride.pickupAt);
  const pickupDateStr = formatIstDate(ride.pickupAt);
  const pickupArea = ride.pickup.address.split(',')[0]?.trim() || ride.pickup.address;
  const dropArea = ride.drop.address.split(',')[0]?.trim() || ride.drop.address;
  const paymentLabel =
    ride.paymentMethod === 'cash'
      ? t('scheduled.payCash')
      : ride.paymentMethod === 'wallet'
        ? t('scheduled.payWallet')
        : t('scheduled.payUpi');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('scheduled.cardA11y', {
        time: pickupTimeStr,
        pickup: pickupArea,
        drop: dropArea,
      })}
      onPress={onPress}
      style={{ minHeight: 48 }}
    >
      <Card style={{ gap: spacing.xs }}>
        {/* Top row: Large pickup time + IST date + status / priority */}
        <View style={styles.topRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.title, { color: colors.textPrimary }]}
            >
              {pickupTimeStr}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {pickupDateStr}
              {showReferenceId ? ` • ${ride.referenceId}` : ''}
            </Text>
          </View>
          <View style={styles.chipCluster}>
            {priority ? (
              <StatusChip label={t('scheduled.priorityChip')} tone="warning" icon="Flame" />
            ) : null}
            <StatusChip label={t(statusMeta.labelKey)} tone={statusMeta.tone} icon={statusMeta.icon} />
          </View>
        </View>

        {/* Route summary */}
        <View
          style={[
            styles.routeBox,
            {
              backgroundColor: colors.glassTile,
              borderColor: colors.glassBorder,
              borderRadius: radii.md,
              padding: spacing.sm,
              gap: 6,
            },
          ]}
        >
          <View style={styles.routeLine}>
            <Icon name="LocateFixed" size={15} color={colors.primary} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              numberOfLines={1}
              style={[typography.bodyStrong, { color: colors.textPrimary, flex: 1 }]}
            >
              {pickupArea}
            </Text>
          </View>
          <View style={styles.routeLine}>
            <Icon name="MapPin" size={15} color={colors.accentText} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              numberOfLines={1}
              style={[typography.body, { color: colors.textSecondary, flex: 1 }]}
            >
              {dropArea}
            </Text>
          </View>
        </View>

        {/* Fare estimate & net earnings */}
        <View style={styles.earningsRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.bodyStrong, { color: colors.online }]}
            >
              {t('scheduled.youEarnAbout', { amount: formatPaise(settlement.netPaise) })}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {ride.finalFarePaise !== undefined
                ? t('scheduled.finalFareLabel', { amount: formatPaise(ride.finalFarePaise) })
                : t('scheduled.estFareLabel', { amount: formatPaise(ride.fareEstimatePaise) })}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}
            >
              {formatDistance(ride.distanceKm)} • {formatMinutes(ride.durationMinutes)}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {paymentLabel}
            </Text>
          </View>
        </View>

        {/* Bonus + Offer countdown + Status reason */}
        <View style={styles.bottomChips}>
          {ride.bonusPaise && ride.bonusPaise > 0 ? (
            <StatusChip
              label={t('scheduled.bonusChip', { amount: formatPaise(ride.bonusPaise) })}
              tone="accent"
              icon="Gift"
            />
          ) : null}
          {ride.status === 'OFFERED' ? (
            <StatusChip
              label={getOfferCountdownLabel(ride.offerExpiresAt, effectiveNowMs, (k, o) => t(k, o))}
              tone="warning"
              icon="Clock"
            />
          ) : null}
        </View>

        {ride.statusReason && (ride.status === 'CANCELLED_BY_RIDER' || ride.status === 'REASSIGNED') ? (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.danger }]}
          >
            {ride.statusReason}
          </Text>
        ) : null}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  chipCluster: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
    maxWidth: '58%',
  },
  routeBox: {
    borderWidth: 1,
  },
  routeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  earningsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bottomChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
});
